'use strict';

const { activeMembership, memberToken, roomCutoff, verifiedChatMembership } = require('./team');

const PROFILES = 'shantu-social-profiles';
const RELATIONS = 'shantu-social-relations';
const MESSAGES = 'shantu-social-messages';
const INBOX = 'shantu-social-inbox';
const LOCATIONS = 'shantu-social-team-locations';
const TEAMS = 'shantu-social-teams';
const MEMBERS = 'shantu-social-team-members';
const INVITES = 'shantu-social-team-invites';
const TEAM_MESSAGES = 'shantu-social-team-messages';
const LIST_LIMIT = 100;

function toRow(item) {
  if (!item) return null;
  const { _id, ...data } = item;
  return { ...data, id: _id };
}

function toDocument(row) {
  const { id, ...data } = row;
  return { _id: id, ...data };
}

async function getRow(db, collection, id) {
  const { data } = await db.collection(collection).doc(id).get();
  return toRow(Array.isArray(data) ? data[0] : data);
}

function timestamp(value) {
  return String(value).padStart(16, '0');
}

function messageOrder(row) {
  return `${timestamp(row.time)}-${row.id}`;
}

function retryableWrite(error) {
  const code = String(error?.code ?? error?.errCode ?? '');
  return code === '11000' || code === '112' ||
    /duplicate key|write.?conflict|transienttransaction/i.test(String(error?.message ?? ''));
}

async function retryWrite(work) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await work();
    } catch (error) {
      if (attempt === 2 || !retryableWrite(error)) throw error;
    }
  }
}

function readTeam(db, id) {
  return activeMembership(
    memberId => getRow(db, MEMBERS, memberId),
    teamId => getRow(db, TEAMS, teamId),
    id,
  );
}

async function canDirect(db, id, peer, pair) {
  const relation = await getRow(db, RELATIONS, pair);
  if (relation?.status === 'accepted') return true;
  return !!memberToken((await readTeam(db, id))?.team, peer);
}

async function transact(db, work) {
  // The Alipay uniCloud wrapper can drop both promises in runTransaction.
  const transaction = await db.startTransaction();
  try {
    const result = await work(transaction);
    await transaction.commit();
    return result;
  } catch (error) {
    await transaction.rollback().catch(() => {});
    throw error;
  }
}

async function saveRow(db, name, previous, next) {
  const { _id, ...data } = toDocument(next);
  const collection = db.collection(name);
  if (previous) await collection.doc(_id).update(data);
  else await collection.add({ _id, ...data });
}

function changeRow(db, collection, id, change, serialize) {
  return transact(db, async transaction => {
    const previous = await getRow(transaction, collection, id);
    const next = await change(previous, transaction);
    if (next !== previous) await saveRow(transaction, collection, previous, serialize(next, previous));
    return next;
  });
}

function createStore(db) {
  const command = db.command;

  async function listByIds(collection, ids, fields) {
    const reads = [];
    for (let start = 0; start < ids.length; start += 50) {
      let query = db.collection(collection).where({ _id: command.in(ids.slice(start, start + 50)) }).limit(50);
      if (fields) query = query.field(fields);
      reads.push(query.get());
    }
    return (await Promise.all(reads)).flatMap(({ data }) => data.map(toRow));
  }

  return {
    getProfile: id => getRow(db, PROFILES, id),
    async putProfile(id, fingerprint, changes) {
      let current = await getRow(db, PROFILES, id);
      if (!current) {
        try {
          const created = { id, fingerprint, name: `山兔 ${id.slice(-4)}`, ...changes };
          await db.collection(PROFILES).add(toDocument(created));
          return created;
        } catch (error) {
          current = await getRow(db, PROFILES, id);
          if (!current) throw error;
        }
      }
      if (current.fingerprint !== fingerprint) return false;
      if (Object.entries(changes).some(([field, value]) => current[field] !== value)) {
        await db.collection(PROFILES).doc(id).update(changes);
      }
      return { ...current, ...changes };
    },
    listProfiles: (ids, avatars = true) => listByIds(PROFILES, ids, { _id: true, name: true, ...(avatars ? { avatar: true } : {}) }),
    async listRelations(id) {
      const statuses = ['pending', 'accepted'];
      const reads = ['low', 'high'].flatMap(side => statuses.map(status =>
        db.collection(RELATIONS).where({ [side]: id, status })
          .orderBy('changedAt', 'desc').limit(LIST_LIMIT).get()));
      const rows = (await Promise.all(reads)).flatMap(({ data }) => data.map(toRow));
      return rows.sort((a, b) => b.changedAt - a.changedAt);
    },
    getRelation: id => getRow(db, RELATIONS, id),
    listRelationsByIds: ids => listByIds(RELATIONS, ids),
    canDirect: (id, peer, pair) => canDirect(db, id, peer, pair),
    changeRelation: (id, change) => changeRow(db, RELATIONS, id, change, row => ({
      ...row,
      changedAt: timestamp(row.changedAt),
    })),
    getMessage: id => getRow(db, MESSAGES, id),
    async listMessages(pair, beforeId, limit, cursor) {
      const where = { pair };
      if (beforeId) where.order = command.lt(messageOrder(cursor));
      const { data } = await db.collection(MESSAGES).where(where)
        .orderBy('order', 'desc').limit(limit).get();
      return data.map(toRow);
    },
    addMessage: (row, recipient) => retryWrite(() => transact(db, async tx => {
      if (!await canDirect(tx, row.from, recipient, row.pair)) return null;
      const saved = await getRow(tx, MESSAGES, row.id);
      const message = saved ?? { ...row, order: messageOrder(row) };
      if (!saved) await saveRow(tx, MESSAGES, null, message);
      const inboxId = `${recipient}-${message.from}`;
      const current = await getRow(tx, INBOX, inboxId);
      const order = message.order ?? messageOrder(message);
      if (!current || current.order < order) {
        await saveRow(tx, INBOX, current, {
          id: inboxId, recipient, from: message.from, messageId: message.id, time: message.time, order,
        });
      }
      return message;
    })),
    getTeamMessage: id => getRow(db, TEAM_MESSAGES, id),
    async listTeamMessages(teamId, after, before, joinedAt, limit) {
      const order = before ? command.lt(timestamp(before)) : command.gt(timestamp(after));
      const { data } = await db.collection(TEAM_MESSAGES).where({ teamId, order })
        .orderBy('order', 'desc').limit(limit).get();
      return data.map(toRow).filter(row => row.sequence > after && row.time >= joinedAt);
    },
    ensureRoomScope: (id, teamId, memberToken) => retryWrite(() => transact(db, async tx => {
      const active = await readTeam(tx, id);
      if (active?.team.id !== teamId || active.member.token !== memberToken) return null;
      if (verifiedChatMembership(active.member)) return active;
      const member = { id, teamId, token: memberToken, chatAfter: roomCutoff(active.team), chatJoinedAt: Date.now() };
      await saveRow(tx, MEMBERS, active.member, member);
      return { team: active.team, member };
    })),
    addTeamMessage: row => retryWrite(() => transact(db, async tx => {
      const active = await readTeam(tx, row.from);
      if (active?.team.id !== row.teamId || active.member.token !== row.memberToken ||
        !verifiedChatMembership(active.member)) return null;
      const { member, team } = active;
      const saved = await getRow(tx, TEAM_MESSAGES, row.id);
      if (saved) return saved.sequence > member.chatAfter && saved.time >= member.chatJoinedAt ? saved : null;
      const { memberToken: _memberToken, ...fields } = row;
      const sequence = roomCutoff(team) + 1;
      const message = { ...fields, sequence, order: timestamp(sequence) };
      await saveRow(tx, TEAM_MESSAGES, null, message);
      const latest = { id: message.id, from: message.from, name: message.fromName, sequence, time: message.time };
      const chatLatest = [latest, ...(team.chatLatest ?? []).filter(item => item.from !== latest.from)].slice(0, 2);
      await tx.collection(TEAMS).doc(team.id).update({ chatSequence: sequence, chatLatest });
      return message;
    })),
    async listInbox(recipient) {
      const { data } = await db.collection(INBOX).where({ recipient })
        .orderBy('order', 'desc').limit(LIST_LIMIT * 2).get();
      return data.map(toRow);
    },
    getLocation: id => getRow(db, LOCATIONS, id),
    changeLocation: (id, change) => changeRow(db, LOCATIONS, id, (previous, tx) => change(previous, {
      getMember: id => getRow(tx, MEMBERS, id),
      getTeam: id => getRow(tx, TEAMS, id),
    }), (row, previous) => ({
      id: row.id,
      teamId: row.teamId,
      sharerToken: row.sharerToken,
      recipients: row.recipients,
      recipientTokens: previous ? command.set(row.recipientTokens) : row.recipientTokens,
      fix: previous && row.fix ? command.set(row.fix) : row.fix,
      expiresAt: timestamp(row.expiresAt),
      stoppedAt: row.stoppedAt,
      ...(typeof row.enabled === 'boolean' ? {
        enabled: row.enabled, grantToken: row.grantToken, consentVersion: row.consentVersion, closedEpoch: row.closedEpoch,
      } : {}),
    })),
    listLocations: ids => listByIds(LOCATIONS, ids),
    getTeamMember: id => getRow(db, MEMBERS, id),
    getTeam: id => getRow(db, TEAMS, id),
    listTeams: ids => listByIds(TEAMS, ids),
    async listTeamInvites(id, incomingOnly = false) {
      const results = await Promise.all((incomingOnly ? ['to'] : ['from', 'to']).map(field =>
        db.collection(INVITES).where({ [field]: id, pending: 'yes' })
          .orderBy('createdAt', 'desc').limit(LIST_LIMIT).get()));
      return results.flatMap(({ data }) => data.map(toRow));
    },
    teamTransaction: work => transact(db, tx => work({
      getMember: id => getRow(tx, MEMBERS, id),
      getTeam: id => getRow(tx, TEAMS, id),
      getInvite: id => getRow(tx, INVITES, id),
      saveMember: (previous, next) => saveRow(tx, MEMBERS, previous, next),
      saveTeam: (previous, next) => saveRow(tx, TEAMS, previous, next),
      saveInvite: (previous, next) => saveRow(tx, INVITES, previous, next),
    })),
  };
}

exports.createStore = createStore;
