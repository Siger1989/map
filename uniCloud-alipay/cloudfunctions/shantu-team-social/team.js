'use strict';

const { randomBytes } = require('node:crypto');
const { publicProfile } = require('./avatar');
const MAX_TEAM_SIZE = 32;

function token() {
  return randomBytes(16).toString('hex');
}

function teamSeat(team, id) {
  return team?.members?.find(member => member.id === id);
}

function memberToken(team, id) {
  return teamSeat(team, id)?.token;
}

async function activeMembership(getMember, getTeam, id) {
  const member = await getMember(id);
  const team = member?.teamId ? await getTeam(member.teamId) : null;
  return member?.token && memberToken(team, id) === member.token ? { member, team } : null;
}

async function activeTeam(getMember, getTeam, id) {
  return (await activeMembership(getMember, getTeam, id))?.team ?? null;
}

function roomCutoff(team) {
  return Math.max(team.chatSequence ?? 0, team.chatLatest?.[0]?.sequence ?? 0);
}

function verifiedChatMembership(member) {
  return Number.isSafeInteger(member?.chatAfter) && Number.isSafeInteger(member?.chatJoinedAt);
}

function validInvite(invite, team) {
  return invite?.pending === 'yes' && invite.teamId === team?.id &&
    invite.inviterToken === memberToken(team, invite.from);
}

async function activeInvites(store, id, team, incomingOnly = false) {
  const invites = await store.listTeamInvites(id, incomingOnly);
  const teamIds = [...new Set(invites.map(invite => invite.teamId))].filter(teamId => teamId !== team?.id);
  const teams = new Map((await store.listTeams(teamIds)).map(team => [team.id, team]));
  if (team) teams.set(team.id, team);
  return invites.filter(invite => validInvite(invite, teams.get(invite.teamId)));
}

async function describeTeam(store, id) {
  const team = await activeTeam(store.getTeamMember, store.getTeam, id);
  const active = await activeInvites(store, id, team);
  const memberIds = team?.members.map(member => member.id) ?? [];
  const incoming = active.filter(invite => invite.to === id && !team).map(invite => invite.from);
  const outgoing = active.filter(invite => invite.from === id).map(invite => invite.to);
  const ids = [...new Set([...memberIds, ...incoming, ...outgoing])];
  const profiles = new Map((await store.listProfiles(ids)).map(row => [row.id, publicProfile(row)]));
  const lookup = list => list.map(id => profiles.get(id)).filter(Boolean);
  return { members: lookup(memberIds), incoming: lookup(incoming), outgoing: lookup(outgoing), teamId: team?.id ?? null };
}

async function inviteMember(tx, id, peer, fail) {
  const inviter = await tx.getMember(id);
  const invited = await tx.getMember(peer);
  if (invited?.teamId) throw fail('对方已在队伍中');
  let team = inviter?.teamId ? await tx.getTeam(inviter.teamId) : null;
  if (!team) {
    const seat = { id, token: token(), chatAfter: 0 };
    team = { id: token(), members: [seat] };
    await tx.saveTeam(null, team);
    await tx.saveMember(inviter, { id, token: seat.token, teamId: team.id, chatAfter: 0, chatJoinedAt: Date.now() });
  } else if (memberToken(team, id) !== inviter.token) {
    throw fail('队伍状态有变化，请刷新后重试');
  }
  if (team.members.length >= MAX_TEAM_SIZE) throw fail('队伍人数已满');
  const inviteId = `${id}-${peer}`;
  const previous = await tx.getInvite(inviteId);
  if (validInvite(previous, team)) return;
  await tx.saveInvite(previous, {
    id: inviteId,
    from: id,
    to: peer,
    teamId: team.id,
    inviterToken: memberToken(team, id),
    pending: 'yes',
    noticeId: token(),
    createdAt: String(Date.now()).padStart(16, '0'),
  });
}

async function replyToInvite(tx, id, peer, join, fail) {
  const invite = await tx.getInvite(`${peer}-${id}`);
  if (!invite || invite.pending !== 'yes') throw fail('找不到收到的入队邀请');
  if (join) {
    const me = await tx.getMember(id);
    if (me?.teamId) throw fail('请先退出当前队伍');
    const team = await tx.getTeam(invite.teamId);
    if (!validInvite(invite, team)) throw fail('队伍邀请已失效');
    if (team.members.length >= MAX_TEAM_SIZE) throw fail('队伍人数已满');
    const seat = { id, token: token(), chatAfter: roomCutoff(team) };
    await tx.saveTeam(team, { id: team.id, members: [...team.members, seat] });
    await tx.saveMember(me, { id, token: seat.token, teamId: team.id, chatAfter: seat.chatAfter, chatJoinedAt: Date.now() });
  }
  await tx.saveInvite(invite, { ...invite, pending: 'no' });
}

async function leaveTeam(tx, id) {
  const me = await tx.getMember(id);
  if (!me?.teamId) return;
  const team = await tx.getTeam(me.teamId);
  if (memberToken(team, id) === me.token) {
    await tx.saveTeam(team, { id: team.id, members: team.members.filter(member => member.id !== id) });
  }
  await tx.saveMember(me, { id, teamId: '', token: '', chatAfter: 0, chatJoinedAt: Date.now() });
}

async function handleTeam(store, id, action, peer, fail) {
  if (action !== 'team') {
    await store.teamTransaction(tx => {
      if (action === 'teamInvite') return inviteMember(tx, id, peer, fail);
      if (action === 'teamLeave') return leaveTeam(tx, id);
      return replyToInvite(tx, id, peer, action === 'teamJoin', fail);
    });
  }
  return describeTeam(store, id);
}

exports.activeTeam = activeTeam;
exports.activeMembership = activeMembership;
exports.activeInvites = activeInvites;
exports.memberToken = memberToken;
exports.teamSeat = teamSeat;
exports.roomCutoff = roomCutoff;
exports.verifiedChatMembership = verifiedChatMembership;
exports.handleTeam = handleTeam;
