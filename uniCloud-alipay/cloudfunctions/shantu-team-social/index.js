'use strict';

const { createHash, timingSafeEqual } = require('node:crypto');
const { createStore } = require('./store');
const { activeTeam, memberToken, handleTeam } = require('./team');

const BODY_LIMIT = 8192;
const MESSAGE_PAGE_SIZE = 30;
const REQUEST_COOLDOWN = 24 * 60 * 60 * 1000;
const LOCATION_SESSION = 4 * 60 * 60 * 1000;
const MAX_SHARE_RECIPIENTS = 32;
const TEAM_ACTIONS = new Set(['team', 'teamInvite', 'teamJoin', 'teamDecline', 'teamLeave']);
const ACTIONS = new Set(['profile', 'friends', 'request', 'accept', 'decline', 'messages', 'send', 'locations', ...TEAM_ACTIONS]);

class RequestError extends Error {
  constructor(message, status = 200, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function digest(domain, value) {
  return createHash('sha256').update(domain).update('\0').update(value).digest('hex');
}

function identity(secret) {
  if (typeof secret !== 'string') throw new RequestError('设备登录凭据无效');
  let key;
  if (/^[a-f0-9]{64}$/i.test(secret)) key = Buffer.from(secret, 'hex');
  if (/^[A-Za-z0-9_-]{43}$/.test(secret)) {
    const decoded = Buffer.from(secret, 'base64url');
    if (decoded.toString('base64url') === secret) key = decoded;
  }
  if (!key) throw new RequestError('设备登录凭据无效');
  return {
    id: digest('shantu-social/public-id/v1', key).slice(0, 12).toUpperCase(),
    fingerprint: digest('shantu-social/credential/v1', key),
  };
}

function ownsProfile(profile, fingerprint) {
  return typeof profile?.fingerprint === 'string' &&
    profile.fingerprint.length === 64 &&
    timingSafeEqual(Buffer.from(profile.fingerprint, 'ascii'), Buffer.from(fingerprint, 'ascii'));
}

function cleanedText(value, length, error) {
  if (typeof value !== 'string') throw new RequestError(error);
  const text = value.trim();
  if (!text || Array.from(text).length > length) throw new RequestError(error);
  return text;
}

function publicProfile({ id, name }) {
  return { id, name };
}

function publicMessage({ id, from, text, time, marker }) {
  return marker ? { id, from, text, time, marker } : { id, from, text, time };
}

function readBody(event) {
  const { body, isBase64Encoded } = event;
  if (typeof body !== 'string') throw new RequestError('请求必须使用 JSON', 400);
  if (body.length > (isBase64Encoded ? Math.ceil(BODY_LIMIT / 3) * 4 : BODY_LIMIT)) {
    throw new RequestError('请求内容过长', 413);
  }
  const decoded = isBase64Encoded ? Buffer.from(body, 'base64') : Buffer.from(body, 'utf8');
  if (decoded.length > BODY_LIMIT) throw new RequestError('请求内容过长', 413);
  let payload;
  try {
    payload = JSON.parse(decoded.toString('utf8'));
  } catch {
    throw new RequestError('请求必须使用 JSON', 400);
  }
  if (!payload || typeof payload !== 'object' || !ACTIONS.has(payload.action)) {
    throw new RequestError('未知操作', 400);
  }
  return payload;
}

function response(statusCode, payload) {
  return {
    mpserverlessComposedResponse: true,
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '600',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
    body: payload ? JSON.stringify(payload) : '',
  };
}

function pairFor(id, peer) {
  const [low, high] = [id, peer].sort();
  return { id: `${low}-${high}`, low, high };
}

function parsePeer(value) {
  if (typeof value !== 'string' || !/^[a-f0-9]{12}$/i.test(value)) {
    throw new RequestError('好友编号无效');
  }
  return value.toUpperCase();
}

function coordinates(value, message) {
  if (!value || !Number.isFinite(value.lng) || !Number.isFinite(value.lat) ||
    Math.abs(value.lng) > 180 || Math.abs(value.lat) > 90) {
    throw new RequestError(message);
  }
  return { lng: value.lng, lat: value.lat };
}

function parseFix(value, now) {
  const point = coordinates(value, '共享定位坐标无效');
  if (!Number.isSafeInteger(value.time) || value.time < now - LOCATION_SESSION || value.time > now + 10000) {
    throw new RequestError('共享定位时间无效');
  }
  return { ...point, time: value.time };
}

function shareRecipients(team, id, value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_SHARE_RECIPIENTS) {
    throw new RequestError('请选择 1 到 32 位队友');
  }
  const recipients = [...new Set(value.map(parsePeer))];
  if (recipients.includes(id) || recipients.some(peer => !memberToken(team, peer))) {
    throw new RequestError('只能向同队队友共享位置');
  }
  return recipients;
}

function locationInactive() {
  return new RequestError('位置共享已停止或过期', 200, 'LOCATION_GRANT_INACTIVE');
}

function validRecipients(row, team, now) {
  if (!row || !team || row.teamId !== team.id || !row.sharerToken ||
    row.sharerToken !== memberToken(team, row.id) || !(Number(row.expiresAt) > now) ||
    !Array.isArray(row.recipients)) return [];
  return row.recipients.filter(id => {
    const token = memberToken(team, id);
    return token && token === row.recipientTokens?.[id];
  });
}

async function handleLocations(store, id, payload) {
  const now = Date.now();
  let committedOwn;
  if (payload.stop !== undefined && typeof payload.stop !== 'boolean') throw new RequestError('位置共享状态无效');
  if (payload.stop && (payload.fix !== undefined || payload.shareWith !== undefined)) {
    throw new RequestError('停止共享时不能同时提交位置或好友');
  }
  if (payload.stop) {
    committedOwn = await store.changeLocation(id, () => ({
      id, recipients: [], fix: null, expiresAt: now, stoppedAt: now, teamId: '', sharerToken: '', recipientTokens: {},
    }));
  } else if (payload.fix !== undefined || payload.shareWith !== undefined) {
    committedOwn = await store.changeLocation(id, async (row, tx) => {
      const team = await activeTeam(tx.getMember, tx.getTeam, id);
      if (payload.shareWith !== undefined && team?.id !== payload.teamId) {
        throw new RequestError('当前队伍已变更，请重新选择队友');
      }
      if (!team) {
        if (payload.shareWith === undefined) throw locationInactive();
        throw new RequestError('加入队伍后才能共享位置');
      }
      const fix = payload.fix === undefined ? null : parseFix(payload.fix, now);
      const recipients = payload.shareWith === undefined ? null : shareRecipients(team, id, payload.shareWith);
      const active = validRecipients(row, team, now);
      if (!recipients && !active.length) throw locationInactive();
      if (now < (row?.stoppedAt ?? 0)) throw new RequestError('位置共享已停止，请重新启用');
      if (fix && fix.time <= (row?.stoppedAt ?? 0)) throw new RequestError('请获取新的定位后再共享');
      const previous = active.length && row.fix?.time >= now - LOCATION_SESSION ? row.fix : null;
      const latest = fix && (!previous || fix.time > previous.time) ? fix : previous;
      if (!recipients && latest === previous) return row;
      return {
        id,
        recipients: recipients ?? active,
        fix: latest,
        expiresAt: recipients ? now + LOCATION_SESSION : Number(row.expiresAt),
        stoppedAt: row?.stoppedAt ?? 0,
        teamId: team.id,
        sharerToken: memberToken(team, id),
        recipientTokens: Object.fromEntries((recipients ?? active).map(peer => [peer, memberToken(team, peer)])),
      };
    });
  }
  const team = await activeTeam(store.getTeamMember, store.getTeam, id);
  if (!team) {
    if (payload.fix !== undefined && payload.shareWith === undefined) throw locationInactive();
    return { locations: [], shareWith: [], expiresAt: 0, teamId: null };
  }
  const [shares, own] = await Promise.all([
    store.listLocations(team.members.filter(member => member.id !== id).map(member => member.id)),
    committedOwn ?? store.getLocation(id),
  ]);
  const currentTime = Date.now();
  const ownActive = validRecipients(own, team, currentTime);
  if (payload.fix !== undefined && payload.shareWith === undefined && !ownActive.length) throw locationInactive();
  const visible = shares.filter(row => row.fix && validRecipients(row, team, currentTime).includes(id));
  const profiles = new Map((await store.listProfiles(visible.map(row => row.id))).map(row => [row.id, row.name]));
  return {
    locations: visible.filter(row => profiles.has(row.id)).map(row => ({
      id: row.id,
      name: profiles.get(row.id),
      ...row.fix,
      expiresAt: Number(row.expiresAt),
    })),
    shareWith: ownActive,
    expiresAt: ownActive.length ? Number(own.expiresAt) : 0,
    teamId: team.id,
  };
}

async function listFriends(store, id) {
  const active = (await store.listRelations(id)).filter(row => row.status !== 'declined');
  const peerIds = active.map(row => row.low === id ? row.high : row.low);
  const profiles = new Map((await store.listProfiles(peerIds)).map(row => [row.id, publicProfile(row)]));
  const lists = { friends: [], incoming: [], outgoing: [] };
  for (const [index, row] of active.entries()) {
    const profile = profiles.get(peerIds[index]);
    if (!profile) continue;
    const list = row.status === 'accepted' ? lists.friends :
      row.requestedBy === id ? lists.outgoing : lists.incoming;
    list.push(profile);
  }
  return lists;
}

async function handleAction(store, payload) {
  const { id, fingerprint } = identity(payload.secret);
  const profile = await store.getProfile(id);
  if (profile && !ownsProfile(profile, fingerprint)) throw new RequestError('设备登录凭据无效');
  if (payload.action === 'profile') {
    if (profile && payload.name === undefined) return publicProfile(profile);
    const name = payload.name === undefined ? `山兔 ${id.slice(-4)}` :
      cleanedText(payload.name, 24, '昵称应为 1 到 24 个字符');
    const saved = await store.putProfile(id, fingerprint, name, payload.name !== undefined);
    if (!saved) throw new RequestError('设备登录凭据无效');
    return publicProfile(saved);
  }
  if (!profile) throw new RequestError('请先初始化好友账号');
  if (payload.action === 'friends') return listFriends(store, id);
  if (payload.action === 'locations') return handleLocations(store, id, payload);
  if (TEAM_ACTIONS.has(payload.action)) {
    let peer;
    if (payload.action !== 'team' && payload.action !== 'teamLeave') {
      peer = parsePeer(payload.peer);
      if (peer === id) throw new RequestError('不能邀请自己的账号');
    }
    if (payload.action === 'teamInvite' &&
      (await store.getRelation(pairFor(id, peer).id))?.status !== 'accepted') {
      throw new RequestError('只能邀请已接受的好友');
    }
    return handleTeam(store, id, payload.action, peer, message => new RequestError(message));
  }

  const peer = parsePeer(payload.peer);
  if (peer === id) throw new RequestError('不能添加自己的账号');
  const pair = pairFor(id, peer);
  if (payload.action === 'request') {
    if (!await store.getProfile(peer)) throw new RequestError('找不到该好友编号');
    await store.changeRelation(pair.id, row => {
      if (row?.status === 'accepted' || row?.status === 'pending' && row.requestedBy === id) return row;
      if (row?.status === 'pending') throw new RequestError('对方已发来申请，请在收到的申请中接受');
      if (row?.status === 'declined' && row.requestedBy === id && Date.now() - row.changedAt < REQUEST_COOLDOWN) {
        throw new RequestError('对方已拒绝，请一天后再试');
      }
      return { ...pair, requestedBy: id, status: 'pending', changedAt: Date.now() };
    });
    return {};
  }
  if (payload.action === 'accept' || payload.action === 'decline') {
    await store.changeRelation(pair.id, row => {
      const status = payload.action === 'accept' ? 'accepted' : 'declined';
      if (!row || row.requestedBy === id) throw new RequestError('找不到收到的好友申请');
      if (row.status === status) return row;
      if (row.status !== 'pending') throw new RequestError('该好友申请已处理');
      return { ...row, status, changedAt: Date.now() };
    });
    return {};
  }

  const relation = await store.getRelation(pair.id);
  if (relation?.status !== 'accepted') throw new RequestError('仅可与已接受的好友私聊');
  if (payload.action === 'messages') {
    let cursor;
    if (payload.before !== undefined) {
      if (typeof payload.before !== 'string' || !/^[a-f0-9]{64}$/.test(payload.before)) {
        throw new RequestError('聊天分页标记无效');
      }
      cursor = await store.getMessage(payload.before);
      if (cursor?.pair !== pair.id) throw new RequestError('聊天分页标记无效');
    }
    const rows = await store.listMessages(pair.id, cursor?.id, MESSAGE_PAGE_SIZE + 1, cursor);
    return {
      messages: rows.slice(0, MESSAGE_PAGE_SIZE).reverse().map(publicMessage),
      more: rows.length > MESSAGE_PAGE_SIZE,
    };
  }

  let marker;
  if (payload.marker !== undefined) {
    const point = coordinates(payload.marker, '地图标记坐标无效');
    const name = cleanedText(payload.marker.name, 80, '地图标记名称应为 1 到 80 个字符');
    marker = { name, ...point };
  }
  const text = marker && (payload.text === undefined || typeof payload.text === 'string' && !payload.text.trim()) ? '' :
    cleanedText(payload.text, 1000, '消息应为 1 到 1000 个字符');
  if (typeof payload.nonce !== 'string' || !/^[A-Za-z0-9_-]{8,128}$/.test(payload.nonce)) {
    throw new RequestError('消息请求编号无效');
  }
  const messageId = digest('shantu-social/message/v1', `${pair.id}:${id}:${payload.nonce}`);
  const message = { id: messageId, pair: pair.id, from: id, text, time: Date.now() };
  if (marker) message.marker = marker;
  const saved = await store.addMessage(message);
  if (saved.text !== text || saved.marker?.name !== marker?.name ||
    saved.marker?.lng !== marker?.lng || saved.marker?.lat !== marker?.lat) {
    throw new RequestError('消息请求编号已用于另一条消息');
  }
  return publicMessage(saved);
}

function createHandler(store) {
  return async function main(event) {
    const method = event?.httpMethod;
    if (method === 'OPTIONS') return response(204);
    if (method !== 'POST') return response(405, { ok: false, error: '仅支持 POST 请求' });
    try {
      const data = await handleAction(store, readBody(event));
      return response(200, { ok: true, data });
    } catch (error) {
      if (error instanceof RequestError) {
        const failure = { ok: false, error: error.message };
        if (error.code) failure.code = error.code;
        return response(error.status, failure);
      }
      return response(503, { ok: false, error: '好友服务暂时不可用，请稍后重试' });
    }
  };
}

exports.createHandler = createHandler;
exports.main = (event) => createHandler(createStore(uniCloud.database()))(event);
