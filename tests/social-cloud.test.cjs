const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { test } = require('node:test');
const { createHandler } = require('../uniCloud-alipay/cloudfunctions/shantu-team-social');
const { createStore } = require('../uniCloud-alipay/cloudfunctions/shantu-team-social/store');

const { localDatabase } = require('./support/social-memory-db.cjs');

function fixture() {
  const db = localDatabase();
  const main = createHandler(createStore(db));
  async function post(secret, action, params) {
    const response = await main({ httpMethod: 'POST', body: JSON.stringify({ action, secret, ...params }) });
    return JSON.parse(response.body);
  }
  async function user(name) {
    const key = randomBytes(32);
    const secret = key.toString('hex');
    const { data: profile } = await post(secret, 'profile', { name });
    return { ...profile, secret, key, post: (action, params) => post(secret, action, params) };
  }
  async function connect(from, to) {
    assert.equal((await from.post('request', { peer: to.id })).ok, true);
    assert.equal((await to.post('accept', { peer: from.id })).ok, true);
  }
  return { db, main, post, user, connect };
}

test('HTTP envelope and deterministic account across secret encodings', async () => {
  const { db, main, post, user } = fixture();
  const alice = await user(' 山兔甲 ');
  assert.match(alice.id, /^[A-F0-9]{12}$/);
  assert.equal(alice.name, '山兔甲');
  assert.deepEqual((await post(alice.key.toString('base64url'), 'profile')).data, { id: alice.id, name: alice.name });
  assert.deepEqual((await alice.post('profile', { name: '兔子' })).data, { id: alice.id, name: '兔子' });
  assert.equal((await post(alice.id, 'friends')).ok, false);
  const stored = db.tables.get('shantu-social-profiles').get(alice.id);
  assert.match(stored.fingerprint, /^[a-f0-9]{64}$/);
  assert.notEqual(stored.fingerprint, alice.secret);
  assert.equal((await main({ httpMethod: 'OPTIONS' })).statusCode, 204);
  assert.equal((await main({ httpMethod: 'GET' })).statusCode, 405);
  assert.equal((await main({ httpMethod: 'POST', body: 'x'.repeat(8193) })).statusCode, 413);
  const body = Buffer.from(JSON.stringify({ action: 'profile', secret: alice.secret })).toString('base64');
  const response = await main({ httpMethod: 'POST', isBase64Encoded: true, body });
  assert.deepEqual(JSON.parse(response.body), { ok: true, data: { id: alice.id, name: '兔子' } });
});

test('only the recipient can accept or decline and pending applications grant no chat access', async () => {
  const { user } = fixture();
  const alice = await user('甲');
  const bob = await user('乙');
  assert.equal((await alice.post('request', { peer: alice.id })).ok, false);
  assert.equal((await bob.post('accept', { peer: alice.id })).ok, false);
  assert.equal((await alice.post('request', { peer: bob.id.toLowerCase() })).ok, true);
  assert.equal((await alice.post('accept', { peer: bob.id })).ok, false);
  assert.equal((await alice.post('decline', { peer: bob.id })).ok, false);
  assert.equal((await alice.post('messages', { peer: bob.id })).ok, false);
  assert.deepEqual((await bob.post('friends')).data.incoming, [{ id: alice.id, name: '甲' }]);
  assert.equal((await bob.post('decline', { peer: alice.id })).ok, true);
  assert.deepEqual((await alice.post('friends')).data.outgoing, []);
  assert.equal((await alice.post('request', { peer: bob.id })).ok, false);
  assert.equal((await bob.post('request', { peer: alice.id })).ok, true);
  assert.equal((await alice.post('accept', { peer: bob.id })).ok, true);
  assert.deepEqual((await bob.post('friends')).data.friends, [{ id: alice.id, name: '甲' }]);
  assert.deepEqual((await alice.post('friends')).data.friends, [{ id: bob.id, name: '乙' }]);
});

test('a failed friendship commit never reports success and the request can be retried', async context => {
  const { db, user } = fixture();
  const alice = await user('甲');
  const bob = await user('乙');
  const startTransaction = db.startTransaction;
  const failedCommit = context.mock.method(db, 'startTransaction', async () => {
    const transaction = await startTransaction();
    return {
      ...transaction,
      async commit() {
        throw new Error('transaction commit failed');
      },
    };
  });
  assert.equal((await alice.post('request', { peer: bob.id })).ok, false);
  assert.deepEqual((await bob.post('friends')).data.incoming, []);
  failedCommit.mock.restore();
  assert.equal((await alice.post('request', { peer: bob.id })).ok, true);
  assert.deepEqual((await bob.post('friends')).data.incoming, [{ id: alice.id, name: '甲' }]);
});

test('messages are paged by stable order, enforce membership and deduplicate sends', async () => {
  const { user, connect } = fixture();
  const alice = await user('甲');
  const bob = await user('乙');
  const other = await user('丙');
  await connect(alice, bob);
  await connect(bob, other);
  const first = { peer: bob.id, text: '第一次', nonce: 'nonce000' };
  const sends = await Promise.all([alice.post('send', first), alice.post('send', first)]);
  assert.deepEqual(sends[0], sends[1]);
  assert.equal((await alice.post('send', { ...first, text: '重复使用 nonce' })).ok, false);
  for (let index = 1; index < 34; index++) {
    assert.equal((await bob.post('send', { peer: alice.id, text: String(index), nonce: `nonce-${index.toString().padStart(4, '0')}` })).ok, true);
  }
  const page = (await bob.post('messages', { peer: alice.id })).data;
  const older = (await bob.post('messages', { peer: alice.id, before: page.messages[0].id })).data;
  assert.deepEqual([older.messages.length, older.more, page.messages.length, page.more], [4, false, 30, true]);
  assert.equal(new Set([...older.messages, ...page.messages].map(message => message.id)).size, 34);
  assert.equal((await other.post('messages', { peer: bob.id, before: page.messages[0].id })).ok, false);
  assert.equal((await other.post('send', { peer: alice.id, text: '未加好友', nonce: 'nonce000' })).ok, false);
});

test('map marker can be the entire message and retries keep its original coordinates', async () => {
  const { user, connect } = fixture();
  const alice = await user('甲');
  const bob = await user('乙');
  await connect(alice, bob);
  const marker = { name: '营地', lng: 103.2, lat: 31.34 };
  const send = { peer: bob.id, marker, nonce: 'marker-01' };
  const message = (await alice.post('send', send)).data;
  assert.equal(message.text, '');
  assert.deepEqual(message.marker, marker);
  assert.deepEqual((await bob.post('messages', { peer: alice.id })).data.messages[0], message);
  assert.equal((await alice.post('send', { ...send, marker: { ...marker, lat: 31.5 } })).ok, false);
  assert.equal((await alice.post('send', { ...send, marker: { ...marker, lat: 91 } })).ok, false);
});

test('shared GPS respects consent, expiry, stale fixes and revocation', async context => {
  let now = Date.now();
  context.mock.method(Date, 'now', () => now);
  const { user, connect } = fixture();
  const alice = await user('甲');
  const bob = await user('乙');
  const other = await user('丙');
  await connect(alice, bob);
  assert.equal((await alice.post('teamInvite', { peer: bob.id })).ok, true);
  const teamId = (await bob.post('teamJoin', { peer: alice.id })).data.teamId;
  const fix = { lng: 103.2, lat: 31.34, time: now - 1000 };
  assert.equal((await alice.post('locations', { shareWith: [other.id], teamId, fix })).ok, false);
  assert.equal((await alice.post('locations', { fix })).ok, false);
  assert.equal((await alice.post('locations', { shareWith: [bob.id], teamId, fix: { ...fix, time: now + 20000 } })).ok, false);
  const started = (await alice.post('locations', { shareWith: [bob.id], teamId, fix })).data;
  const expiry = started.expiresAt;
  assert.deepEqual(started.shareWith, [bob.id]);
  assert.equal(expiry, now + 4 * 60 * 60 * 1000);
  assert.deepEqual((await bob.post('locations')).data.locations, [{ id: alice.id, name: '甲', ...fix, expiresAt: expiry }]);
  assert.deepEqual((await other.post('locations')).data.locations, []);

  now += 60000;
  assert.equal((await alice.post('locations', { fix: { ...fix, lat: 30, time: fix.time - 1 } })).data.expiresAt, expiry);
  assert.equal((await bob.post('locations')).data.locations[0].lat, fix.lat);
  await connect(alice, other);
  assert.equal((await alice.post('teamInvite', { peer: other.id })).ok, true);
  assert.equal((await other.post('teamJoin', { peer: alice.id })).ok, true);
  assert.deepEqual((await alice.post('locations', { shareWith: [other.id], teamId })).data.shareWith, [other.id]);
  assert.deepEqual((await bob.post('locations')).data.locations, []);
  assert.equal((await other.post('locations')).data.locations[0].time, fix.time);
  const stopped = (await alice.post('locations', { stop: true })).data;
  assert.deepEqual(stopped.shareWith, []);
  assert.equal(stopped.expiresAt, 0);
  assert.deepEqual((await other.post('locations')).data.locations, []);
  assert.equal((await alice.post('locations', { fix })).ok, false);
  const fresh = { ...fix, time: now + 1 };
  assert.equal((await alice.post('locations', { shareWith: [bob.id], teamId, fix: fresh })).ok, true);
  now += 4 * 60 * 60 * 1000 + 1;
  assert.deepEqual((await bob.post('locations')).data.locations, []);
  assert.deepEqual((await alice.post('locations')).data.shareWith, []);
  assert.equal((await alice.post('locations', { fix: { ...fix, time: now } })).ok, false);
});

test('own location grant is returned when the batch read is stale', async context => {
  const { db, user, connect } = fixture();
  const alice = await user('甲');
  const bob = await user('乙');
  await connect(alice, bob);
  await alice.post('teamInvite', { peer: bob.id });
  const { teamId } = (await bob.post('teamJoin', { peer: alice.id })).data;

  const collection = db.collection;
  context.mock.method(db, 'collection', name => {
    const ref = collection(name);
    if (name !== 'shantu-social-team-locations') return ref;
    return {
      ...ref,
      where: () => ({
        limit() { return this; },
        async get() { return { data: [] }; },
      }),
    };
  });
  const authorized = (await alice.post('locations', { shareWith: [bob.id], teamId })).data;
  assert.deepEqual(authorized.shareWith, [bob.id]);
  assert.ok(authorized.expiresAt > Date.now());
  assert.deepEqual((await alice.post('locations')).data.shareWith, [bob.id]);
});

test('team invitations require a friend and consent, with acceptance bound to the inviter membership', async () => {
  const { user, connect } = fixture();
  const alice = await user('甲');
  const bob = await user('乙');
  const carol = await user('丙');
  await connect(alice, bob);
  await connect(bob, carol);
  assert.equal((await alice.post('teamInvite', { peer: carol.id })).ok, false);
  assert.equal((await bob.post('teamJoin', { peer: alice.id })).ok, false);
  const starting = (await alice.post('teamInvite', { peer: bob.id })).data;
  assert.deepEqual(starting.members, [{ id: alice.id, name: alice.name }]);
  assert.deepEqual(starting.outgoing, [{ id: bob.id, name: bob.name }]);
  assert.deepEqual((await bob.post('team')).data.incoming, [{ id: alice.id, name: alice.name }]);
  assert.equal((await bob.post('teamDecline', { peer: alice.id })).ok, true);
  assert.deepEqual((await alice.post('team')).data.outgoing, []);
  assert.equal((await alice.post('teamInvite', { peer: bob.id })).ok, true);
  assert.equal((await bob.post('teamJoin', { peer: alice.id })).data.teamId, starting.teamId);
  assert.equal((await bob.post('teamInvite', { peer: carol.id })).ok, true);
  assert.equal((await bob.post('teamLeave')).data.teamId, null);
  assert.deepEqual((await carol.post('team')).data.incoming, []);
  assert.equal((await carol.post('teamJoin', { peer: bob.id })).ok, false);
  assert.equal((await alice.post('teamInvite', { peer: bob.id })).ok, true);
  assert.equal((await bob.post('teamJoin', { peer: alice.id })).data.teamId, starting.teamId);
  assert.equal((await carol.post('teamJoin', { peer: bob.id })).ok, false);
  assert.equal((await bob.post('teamInvite', { peer: carol.id })).ok, true);
  const joined = (await carol.post('teamJoin', { peer: bob.id })).data;
  assert.equal(joined.teamId, starting.teamId);
  assert.deepEqual(joined.members.map(member => member.id), [alice.id, bob.id, carol.id]);
  assert.equal((await alice.post('send', { peer: carol.id, text: '未加好友', nonce: 'nonce000' })).ok, false);
});

test('a recipient can commit membership to at most one team when accepting two invites concurrently', async () => {
  const { user, connect } = fixture();
  const alice = await user('甲');
  const bob = await user('乙');
  const carol = await user('丙');
  await connect(alice, bob);
  await connect(carol, bob);
  await alice.post('teamInvite', { peer: bob.id });
  await carol.post('teamInvite', { peer: bob.id });
  const results = await Promise.all([alice, carol].map(inviter => bob.post('teamJoin', { peer: inviter.id })));
  const accepted = results.filter(result => result.ok);
  assert.equal(accepted.length, 1);
  assert.equal((await bob.post('team')).data.teamId, accepted[0].data.teamId);
  const rosters = await Promise.all([alice, carol].map(inviter => inviter.post('team')));
  assert.equal(rosters.filter(result => result.data.members.some(member => member.id === bob.id)).length, 1);
});

test('location grants fail closed for legacy rows and cannot revive after either teammate rejoins', async () => {
  const { db, user, connect } = fixture();
  const alice = await user('甲');
  const bob = await user('乙');
  const carol = await user('丙');
  await connect(alice, bob);
  await connect(bob, carol);
  const fix = { lng: 103.2, lat: 31.34, time: Date.now() };
  assert.equal((await alice.post('locations', { shareWith: [bob.id], fix })).ok, false);
  const legacy = {
    _id: alice.id, recipients: [bob.id], fix, expiresAt: String(Date.now() + 1000000).padStart(16, '0'),
  };
  await db.collection('shantu-social-locations').add(legacy);
  assert.deepEqual((await bob.post('locations')).data.locations, []);
  await alice.post('teamInvite', { peer: bob.id });
  await bob.post('teamJoin', { peer: alice.id });
  await bob.post('teamInvite', { peer: carol.id });
  const teamId = (await carol.post('teamJoin', { peer: bob.id })).data.teamId;
  assert.deepEqual((await bob.post('locations')).data.locations, []);
  assert.equal((await alice.post('locations', { fix })).code, 'LOCATION_GRANT_INACTIVE');
  assert.equal((await alice.post('locations', { shareWith: [carol.id], fix })).ok, false);
  assert.equal((await alice.post('locations', { shareWith: [carol.id], teamId: 'old-team', fix })).ok, false);
  const grant = await alice.post('locations', { shareWith: [carol.id], teamId, fix });
  assert.equal(grant.data.teamId, teamId);
  assert.deepEqual(db.tables.get('shantu-social-locations').get(alice.id), legacy);
  assert.deepEqual(db.tables.get('shantu-social-team-locations').get(alice.id).fix, fix);
  assert.deepEqual((await carol.post('locations')).data.locations.map(location => location.id), [alice.id]);
  assert.deepEqual((await bob.post('locations')).data.locations, []);

  await carol.post('teamLeave');
  await bob.post('teamInvite', { peer: carol.id });
  assert.equal((await carol.post('teamJoin', { peer: bob.id })).data.teamId, teamId);
  assert.deepEqual((await carol.post('locations')).data.locations, []);
  assert.equal((await alice.post('locations', { fix })).code, 'LOCATION_GRANT_INACTIVE');

  assert.equal((await alice.post('locations', { shareWith: [carol.id], teamId, fix })).ok, true);
  await alice.post('teamLeave');
  assert.deepEqual((await carol.post('locations')).data.locations, []);
  await bob.post('teamInvite', { peer: alice.id });
  assert.equal((await alice.post('teamJoin', { peer: bob.id })).data.teamId, teamId);
  assert.deepEqual((await carol.post('locations')).data.locations, []);
  assert.equal((await alice.post('locations', { fix })).code, 'LOCATION_GRANT_INACTIVE');
  assert.equal((await alice.post('locations', { stop: true })).ok, true);
  assert.deepEqual(db.tables.get('shantu-social-locations').get(alice.id), legacy);
  assert.equal(db.tables.get('shantu-social-team-locations').get(alice.id).fix, null);
});
