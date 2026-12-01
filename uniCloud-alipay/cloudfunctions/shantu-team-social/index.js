'use strict';

const { createHash, randomBytes, timingSafeEqual } = require('node:crypto');
const { isDeepStrictEqual } = require('node:util');
const { createStore } = require('./store');
const { activeTeam, activeMembership, activeInvites, memberToken, verifiedChatMembership, handleTeam } = require('./team');
const { validAvatar, publicProfile } = require('./avatar');

const BODY_LIMIT = 8192;
const PROFILE_BODY_LIMIT = 20000;
const ROUTE_BODY_LIMIT = 32000;
const ROUTE_POINT_LIMIT = 512;
const MESSAGE_PAGE_SIZE = 30;
const REQUEST_COOLDOWN = 24 * 60 * 60 * 1000;
const LOCATION_SESSION = 4 * 60 * 60 * 1000;
const TEAM_ACTIONS = new Set(['team', 'teamInvite', 'teamJoin', 'teamDecline', 'teamLeave']);
const ACTIONS = new Set(['profile', 'friends', 'inbox', 'notificationInbox', 'request', 'accept', 'decline', 'messages', 'send', 'teamMessages', 'teamSend', 'locations', ...TEAM_ACTIONS]);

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
    key,
  };
}

function matchingDigest(stored, expected) {
  return typeof stored === 'string' && /^[a-f0-9]{64}$/.test(stored) &&
    timingSafeEqual(Buffer.from(stored, 'ascii'), Buffer.from(expected, 'ascii'));
}

function cleanedText(value, length, error) {
  if (typeof value !== 'string') throw new RequestError(error);
  const text = value.trim();
  if (!text || Array.from(text).length > length) throw new RequestError(error);
  return text;
}

function publicMessage({ id, from, text, time, marker, kind, route, fromName }) {
  const message = { id, from, text, time };
  if (marker) message.marker = marker;
  if (kind === 'route') Object.assign(message, { kind, route });
  if (fromName !== undefined) message.fromName = fromName;
  return message;
}

function readBody(event) {
  const { body, isBase64Encoded } = event;
  if (typeof body !== 'string') throw new RequestError('请求必须使用 JSON', 400);
  if (body.length > (isBase64Encoded ? Math.ceil(ROUTE_BODY_LIMIT / 3) * 4 : ROUTE_BODY_LIMIT)) {
    throw new RequestError('请求内容过长', 413);
  }
  const decoded = isBase64Encoded ? Buffer.from(body, 'base64') : Buffer.from(body, 'utf8');
  if (decoded.length > ROUTE_BODY_LIMIT) throw new RequestError('请求内容过长', 413);
  let payload;
  try {
    payload = JSON.parse(decoded.toString('utf8'));
  } catch {
    if (decoded.length > BODY_LIMIT) throw new RequestError('请求内容过长', 413);
    throw new RequestError('请求必须使用 JSON', 400);
  }
  if (!payload || typeof payload !== 'object' || !ACTIONS.has(payload.action)) {
    throw new RequestError('未知操作', 400);
  }
  const limit = payload.action === 'profile' ? PROFILE_BODY_LIMIT :
    (payload.action === 'send' || payload.action === 'teamSend') && payload.kind === 'route' ? ROUTE_BODY_LIMIT : BODY_LIMIT;
  if (decoded.length > limit) {
    throw new RequestError('请求内容过长', 413);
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
      'X-Shantu-Social-Revision': '2026-12-01-team-chat',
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

function parseRoute(value) {
  if (!value || !Array.isArray(value.coordinates) || value.coordinates.length < 2 ||
    value.coordinates.length > ROUTE_POINT_LIMIT) {
    throw new RequestError('路线需要 2 到 512 个坐标点');
  }
  const name = cleanedText(value.name, 80, '路线名称应为 1 到 80 个字符');
  const points = value.coordinates.map(point => {
    if (!Array.isArray(point) || point.length !== 2) throw new RequestError('路线坐标无效');
    const { lng, lat } = coordinates({ lng: point[0], lat: point[1] }, '路线坐标无效');
    return [lng || 0, lat || 0];
  });
  const route = { name, coordinates: points };
  if (value.breaks !== undefined) {
    if (!Array.isArray(value.breaks) || value.breaks.length >= points.length ||
      value.breaks.some((index, position) => !Number.isInteger(index) || index <= 0 ||
        index >= points.length || position > 0 && index <= value.breaks[position - 1])) {
      throw new RequestError('路线分段无效');
    }
    if (value.breaks.length) route.breaks = value.breaks;
  }
  return route;
}

function parseFix(value, now, source) {
  const point = coordinates(value, '共享定位坐标无效');
  if (source !== undefined && source !== 'gps') throw new RequestError('只能提交设备 GPS 定位');
  if (value.accuracy !== undefined && (!Number.isFinite(value.accuracy) || value.accuracy < 0 || value.accuracy > 5000)) {
    throw new RequestError('GPS 定位精度无效');
  }
  if (!Number.isSafeInteger(value.time) || value.time < now - LOCATION_SESSION || value.time > now + 10000) {
    throw new RequestError('共享定位时间无效');
  }
  return { ...point, time: value.time };
}

function locationInactive() {
  return new RequestError('位置共享已停止或过期', 200, 'LOCATION_GRANT_INACTIVE');
}

function locationBinding(row, team, id) {
  return !!(row?.enabled && row.consentVersion === 1 && row.grantToken && team &&
    row.teamId === team.id && row.sharerToken && row.sharerToken === memberToken(team, id));
}

function sharingConsentNonce(row, team, id) {
  const seat = memberToken(team, id);
  return seat ? digest('shantu-social/location-consent/v1', `${team.id}:${seat}:${row?.closedEpoch ?? ''}`) : null;
}

function modernLocation(id, team, enabled, now, closedEpoch) {
  return {
    id, enabled, consentVersion: 1, recipients: [], recipientTokens: {}, fix: null,
    expiresAt: now, stoppedAt: enabled ? 0 : now,
    teamId: team?.id ?? '', sharerToken: memberToken(team, id) ?? '',
    grantToken: enabled && team ? randomBytes(16).toString('hex') : '',
    closedEpoch: enabled ? closedEpoch ?? '' : randomBytes(16).toString('hex'),
  };
}

function updateModernLocation(store, id, payload, now) {
  return store.changeLocation(id, async (row, tx) => {
    const team = await activeTeam(tx.getMember, tx.getTeam, id);
    const bound = locationBinding(row, team, id);
    if (payload.fix !== undefined) {
      if (!bound || team.id !== payload.teamId ||
        row.grantToken !== payload.grantToken) throw locationInactive();
      const fix = parseFix(payload.fix, now, payload.source);
      if (row.fix && fix.time <= row.fix.time) return row;
      return { ...row, fix, expiresAt: fix.time + LOCATION_SESSION };
    }
    if (payload.enabled === false) return modernLocation(id, null, false, now);
    if (payload.consentVersion !== 1) throw new RequestError('请先单独确认共享位置');
    if (!team || team.id !== payload.teamId) {
      throw new RequestError('当前队伍已变更，请刷新后重试');
    }
    if (payload.consentNonce !== sharingConsentNonce(row, team, id)) {
      throw new RequestError('共享状态已变更，请刷新后重新确认');
    }
    if (bound) return row;
    return modernLocation(id, team, true, now, row?.closedEpoch);
  });
}

function modernStatus(row, team, id, now) {
  const enabled = locationBinding(row, team, id);
  return {
    enabled,
    grantToken: enabled ? row.grantToken : null,
    teamId: team?.id ?? null,
    expiresAt: enabled ? now + LOCATION_SESSION : 0,
    myFixTime: enabled ? row.fix?.time ?? null : null,
    consentNonce: sharingConsentNonce(row, team, id),
  };
}

async function handleLocations(store, id, payload) {
  const now = Date.now();
  const modern = payload.teamPolicy === true;
  if (payload.shareWith !== undefined || !modern && (payload.fix !== undefined || payload.enabled !== undefined)) throw locationInactive();
  if ((payload.enabled !== undefined && typeof payload.enabled !== 'boolean') ||
    (payload.stop !== undefined && (typeof payload.stop !== 'boolean' || modern)) ||
    (payload.fix !== undefined && payload.enabled !== undefined) ||
    (payload.uploadOnly !== undefined && (payload.uploadOnly !== true || payload.fix === undefined))) {
    throw new RequestError('位置共享参数无效');
  }
  const write = payload.enabled !== undefined || payload.fix !== undefined || payload.stop === true;
  const own = write ? await updateModernLocation(store, id, payload.stop ? { enabled: false } : payload, now) : undefined;
  const [team, currentOwn] = await Promise.all([
    activeTeam(store.getTeamMember, store.getTeam, id), own ?? (modern ? store.getLocation(id) : null),
  ]);
  const status = modern ? modernStatus(currentOwn, team, id, Date.now()) : null;
  if (payload.fix !== undefined && !status?.grantToken) throw locationInactive();
  if (payload.uploadOnly) {
    const { consentNonce: _consentNonce, ...receipt } = status;
    return receipt;
  }
  const peers = team?.members.filter(member => member.id !== id).map(member => member.id) ?? [];
  const shares = await store.listLocations(peers);
  const currentTime = Date.now();
  const visible = shares.filter(row => row.fix && locationBinding(row, team, row.id) && Number(row.expiresAt) > currentTime);
  const profiles = new Map((await store.listProfiles(visible.map(row => row.id))).map(row => [row.id, publicProfile(row)]));
  return {
    locations: visible.filter(row => profiles.has(row.id)).map(row => ({
      ...profiles.get(row.id),
      ...row.fix,
      expiresAt: Number(row.expiresAt),
    })),
    shareWith: status?.grantToken ? peers : [],
    expiresAt: 0,
    teamId: team?.id ?? null,
    ...status,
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

async function listInbox(store, id) {
  const [allRows, membership] = await Promise.all([
    store.listInbox(id), activeMembership(store.getTeamMember, store.getTeam, id),
  ]);
  const team = membership?.team;
  const knownPeers = new Set(team?.members.map(member => member.id) ?? []);
  const relationIds = allRows.map(row => pairFor(id, row.from).id);
  const [relations, pending] = await Promise.all([
    store.listRelationsByIds(relationIds),
    team ? [] : activeInvites(store, id, null, true),
  ]);
  const accepted = new Set(relations.filter(row => row.status === 'accepted').map(row => row.id));
  const rows = allRows.filter(row => knownPeers.has(row.from) || accepted.has(pairFor(id, row.from).id));
  const invites = pending.filter(invite => invite.to === id);
  const member = membership?.member;
  const teamItem = verifiedChatMembership(member) && team.chatLatest?.find(item =>
    item.from !== id && item.sequence > member.chatAfter && item.time >= member.chatJoinedAt);
  const profileIds = [...new Set([...rows.map(row => row.from), ...invites.map(invite => invite.from)])];
  const profiles = new Map((await store.listProfiles(profileIds, false)).map(row => [row.id, row.name]));
  const result = {
    items: rows.filter(row => profiles.has(row.from)).map(row => ({
      peer: row.from,
      name: profiles.get(row.from),
      id: row.messageId,
      time: row.time,
      ...(!accepted.has(pairFor(id, row.from).id) ? { teamId: team.id } : {}),
    })),
  };
  if (teamItem) result.team = { teamId: team.id, id: teamItem.id, time: teamItem.time, name: teamItem.name };
  if (invites.length) {
    result.teamInvites = invites.filter(row => profiles.has(row.from)).map(row => ({
      peer: row.from, name: profiles.get(row.from), id: row.noticeId ?? `${row.id}:${row.createdAt}`, time: Number(row.createdAt),
    }));
  }
  return result;
}

function messagePage(rows) {
  return {
    messages: rows.slice(0, MESSAGE_PAGE_SIZE).reverse().map(publicMessage),
    more: rows.length > MESSAGE_PAGE_SIZE,
  };
}

function cursorId(value) {
  if (typeof value !== 'string' || !/^[a-f0-9]{64}$/.test(value)) throw new RequestError('聊天分页标记无效');
  return value;
}

function parseMessage(payload) {
  let marker;
  let route;
  if (payload.kind !== undefined || payload.route !== undefined) {
    if (payload.kind !== 'route' || payload.marker !== undefined) throw new RequestError('消息附件类型无效');
    route = parseRoute(payload.route);
  }
  if (payload.marker !== undefined) {
    const point = coordinates(payload.marker, '地图标记坐标无效');
    const name = cleanedText(payload.marker.name, 80, '地图标记名称应为 1 到 80 个字符');
    marker = { name, ...point };
  }
  const text = (marker || route) && (payload.text === undefined || typeof payload.text === 'string' && !payload.text.trim()) ? '' :
    cleanedText(payload.text, 1000, '消息应为 1 到 1000 个字符');
  if (typeof payload.nonce !== 'string' || !/^[A-Za-z0-9_-]{8,128}$/.test(payload.nonce)) {
    throw new RequestError('消息请求编号无效');
  }
  const fields = { text, time: Date.now() };
  if (marker) fields.marker = marker;
  if (route) Object.assign(fields, { kind: 'route', route });
  return fields;
}

function matchSent(saved, fields) {
  if (saved.text !== fields.text || saved.marker?.name !== fields.marker?.name ||
    saved.marker?.lng !== fields.marker?.lng || saved.marker?.lat !== fields.marker?.lat ||
    !isDeepStrictEqual(saved.route, fields.route)) {
    throw new RequestError('消息请求编号已用于另一条消息');
  }
  return publicMessage(saved);
}

async function handleTeamChat(store, profile, payload) {
  let membership = await activeMembership(store.getTeamMember, store.getTeam, profile.id);
  if (!membership || membership.team.id !== payload.teamId) throw new RequestError('仅可访问当前队伍聊天');
  if (!verifiedChatMembership(membership.member)) {
    membership = await store.ensureRoomScope(profile.id, membership.team.id, membership.member.token);
    if (!membership) throw new RequestError('仅可访问当前队伍聊天');
  }
  const { team, member } = membership;
  const after = member.chatAfter;
  if (payload.action === 'teamMessages') {
    let before;
    if (payload.before !== undefined) {
      const cursor = await store.getTeamMessage(cursorId(payload.before));
      if (cursor?.teamId !== team.id || cursor.sequence <= after || cursor.time < member.chatJoinedAt) {
        throw new RequestError('聊天分页标记无效');
      }
      before = cursor.sequence;
    }
    return messagePage(await store.listTeamMessages(team.id, after, before, member.chatJoinedAt, MESSAGE_PAGE_SIZE + 1));
  }
  const fields = parseMessage(payload);
  const id = digest('shantu-social/team-message/v1', `${team.id}:${profile.id}:${payload.nonce}`);
  const saved = await store.addTeamMessage({
    ...fields, id, teamId: team.id, from: profile.id, fromName: profile.name, memberToken: member.token,
  });
  if (!saved) throw new RequestError('当前队伍已变更，请刷新后重试');
  return matchSent(saved, fields);
}

async function notificationInbox(store, payload) {
  if (typeof payload.user !== 'string' || !/^[A-Fa-f0-9]{12}$/.test(payload.user) ||
    typeof payload.notificationToken !== 'string' || !/^[a-f0-9]{64}$/.test(payload.notificationToken)) {
    throw new RequestError('收件通知凭据无效');
  }
  const id = payload.user.toUpperCase();
  const profile = await store.getProfile(id);
  const verification = digest('shantu-social/notification-verifier/v1', payload.notificationToken);
  if (!matchingDigest(profile?.notificationDigest, verification)) throw new RequestError('收件通知凭据无效');
  return listInbox(store, id);
}

async function handleAction(store, payload) {
  if (payload.action === 'notificationInbox') return notificationInbox(store, payload);
  const { id, fingerprint, key } = identity(payload.secret);
  const profile = await store.getProfile(id);
  if (profile && !matchingDigest(profile.fingerprint, fingerprint)) throw new RequestError('设备登录凭据无效');
  if (payload.action === 'profile') {
    if (payload.existingOnly !== undefined && typeof payload.existingOnly !== 'boolean') {
      throw new RequestError('恢复验证参数无效');
    }
    if (payload.existingOnly === true) {
      if (!profile) throw new RequestError('找不到该恢复凭据对应的账号', 200, 'IDENTITY_NOT_FOUND');
      return publicProfile(profile);
    }
    if (profile && payload.name === undefined && payload.avatar === undefined) return publicProfile(profile);
    const changes = {};
    if (payload.name !== undefined) changes.name = cleanedText(payload.name, 24, '昵称应为 1 到 24 个字符');
    if (payload.avatar !== undefined) {
      if (!validAvatar(payload.avatar)) throw new RequestError('头像应为不超过 128 像素和 12 KB 的 JPEG 图片');
      changes.avatar = payload.avatar;
    }
    const saved = await store.putProfile(id, fingerprint, changes);
    if (!saved) throw new RequestError('设备登录凭据无效');
    return publicProfile(saved);
  }
  if (!profile) throw new RequestError('请先初始化好友账号');
  if (payload.action === 'friends') return listFriends(store, id);
  if (payload.action === 'inbox') {
    const result = await listInbox(store, id);
    if (payload.notificationAccess !== true) return result;
    const notificationToken = digest('shantu-social/notification-token/v1', key);
    const notificationDigest = digest('shantu-social/notification-verifier/v1', notificationToken);
    if (!matchingDigest(profile.notificationDigest, notificationDigest)) {
      if (!await store.putProfile(id, fingerprint, { notificationDigest })) throw new RequestError('设备登录凭据无效');
    }
    return { ...result, notificationToken };
  }
  if (payload.action === 'locations') return handleLocations(store, id, payload);
  if (payload.action === 'teamMessages' || payload.action === 'teamSend') return handleTeamChat(store, profile, payload);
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

  if (!await store.canDirect(id, peer, pair.id)) throw new RequestError('只能与好友或当前队友私聊');
  if (payload.action === 'messages') {
    let cursor;
    if (payload.before !== undefined) {
      cursor = await store.getMessage(cursorId(payload.before));
      if (cursor?.pair !== pair.id) throw new RequestError('聊天分页标记无效');
    }
    const rows = await store.listMessages(pair.id, cursor?.id, MESSAGE_PAGE_SIZE + 1, cursor);
    return messagePage(rows);
  }

  const fields = parseMessage(payload);
  const messageId = digest('shantu-social/message/v1', `${pair.id}:${id}:${payload.nonce}`);
  const message = { ...fields, id: messageId, pair: pair.id, from: id };
  const saved = await store.addMessage(message, peer);
  if (!saved) throw new RequestError('只能与好友或当前队友私聊');
  return matchSent(saved, fields);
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
