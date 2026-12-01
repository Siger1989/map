const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { test } = require('node:test');
const { createHandler } = require('../uniCloud-alipay/cloudfunctions/shantu-team-social');
const { createStore } = require('../uniCloud-alipay/cloudfunctions/shantu-team-social/store');

const { localDatabase } = require('./support/social-memory-db.cjs');

const TINY_JPEG = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAACAAIDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAABAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCfABob/9k=';
const AVATAR = `data:image/jpeg;base64,${TINY_JPEG}`;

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

async function enableLocation(user, teamId) {
  const { consentNonce } = (await user.post('locations', { teamPolicy: true })).data;
  assert.match(consentNonce, /^[0-9a-f]{64}$/);
  const result = await user.post('locations', { teamPolicy: true, teamId, enabled: true, consentVersion: 1, consentNonce });
  assert.equal(result.ok, true);
  return result.data;
}

function gps(user, grant, fix, extras) {
  return user.post('locations', {
    teamPolicy: true, teamId: grant.teamId, grantToken: grant.grantToken, fix, source: 'gps', ...extras,
  });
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

test('backup verification recovers only the exact existing device identity without creating or modifying profiles', async () => {
  const { db, post, user } = fixture();
  const original = await user('原账号');
  const missing = randomBytes(32).toString('hex');
  assert.equal((await post(missing, 'profile', { existingOnly: true })).code, 'IDENTITY_NOT_FOUND');
  assert.equal((await post(missing, 'profile', { existingOnly: 'true' })).ok, false);
  assert.equal(db.tables.get('shantu-social-profiles').size, 1);
  const restored = await post(original.key.toString('base64url'), 'profile', { existingOnly: true, name: '不应修改' });
  assert.deepEqual(restored.data, { id: original.id, name: '原账号' });
  assert.equal((await original.post('profile')).data.name, '原账号');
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

test('a bounded JPEG is visible to authorized peers and a legacy rename preserves it', async () => {
  const { user, connect } = fixture();
  const alice = await user('甲');
  const bob = await user('乙');
  const stranger = await user('丙');
  assert.equal((await alice.post('profile', { avatar: AVATAR })).data.avatar, AVATAR);
  assert.equal((await alice.post('profile', { name: '甲改名' })).data.avatar, AVATAR);
  assert.equal((await alice.post('profile', { avatar: 'data:image/svg+xml;base64,PHN2Zz4=' })).ok, false);
  assert.equal((await alice.post('profile', { avatar: AVATAR.slice(0, -4) })).ok, false);
  const large = Buffer.from(TINY_JPEG, 'base64');
  large.writeUInt16BE(129, large.indexOf(Buffer.from([0xff, 0xc0])) + 7);
  assert.equal((await alice.post('profile', { avatar: `data:image/jpeg;base64,${large.toString('base64')}` })).ok, false);
  assert.equal((await alice.post('profile', { avatar: `data:image/jpeg;base64,${'A'.repeat(16388)}` })).ok, false);
  assert.deepEqual((await stranger.post('friends')).data.friends, []);

  await connect(alice, bob);
  assert.deepEqual((await bob.post('friends')).data.friends, [{ id: alice.id, name: '甲改名', avatar: AVATAR }]);
  await alice.post('teamInvite', { peer: bob.id });
  const joined = (await bob.post('teamJoin', { peer: alice.id })).data;
  assert.equal(joined.members.find(row => row.id === alice.id).avatar, AVATAR);
  const fix = { lng: 103.2, lat: 31.4, time: Date.now() };
  await gps(alice, await enableLocation(alice, joined.teamId), fix);
  assert.equal((await bob.post('locations')).data.locations[0].avatar, AVATAR);
  assert.deepEqual((await stranger.post('locations')).data.locations, []);
  assert.deepEqual((await alice.post('profile', { avatar: '' })).data, { id: alice.id, name: '甲改名' });
});

test('inbox returns latest inbound metadata only and a retry cannot move it backwards', async context => {
  let now = Date.now();
  context.mock.method(Date, 'now', () => now);
  const { user, connect } = fixture();
  const alice = await user('甲');
  const bob = await user('乙');
  const carol = await user('丙');
  await connect(alice, bob);
  await connect(carol, bob);
  await alice.post('profile', { avatar: AVATAR });
  const first = { peer: bob.id, text: '最早这条', nonce: 'inbox-old' };
  const original = (await alice.post('send', first)).data;
  now += 10;
  const latest = (await alice.post('send', { peer: bob.id, text: '最新这条', nonce: 'inbox-new' })).data;
  now += 10;
  const secondPeer = (await carol.post('send', { peer: bob.id, text: '另一位', nonce: 'inbox-alt' })).data;
  assert.deepEqual((await alice.post('send', first)).data, original);
  assert.deepEqual((await alice.post('inbox')).data.items, []);
  await alice.post('profile', { name: '甲改名' });
  assert.deepEqual((await bob.post('inbox')).data.items, [
    { peer: carol.id, name: '丙', id: secondPeer.id, time: secondPeer.time },
    { peer: alice.id, name: '甲改名', id: latest.id, time: latest.time },
  ]);
});

test('notification token is bound to one account and cannot access chats or GPS', async () => {
  const { db, post, user, connect } = fixture();
  const alice = await user('甲');
  const bob = await user('乙');
  await connect(alice, bob);
  const message = (await alice.post('send', { peer: bob.id, text: '收件', nonce: 'notify-1' })).data;
  const enrollment = (await bob.post('inbox', { notificationAccess: true })).data;
  assert.match(enrollment.notificationToken, /^[0-9a-f]{64}$/);
  assert.equal((await bob.post('inbox', { notificationAccess: true })).data.notificationToken, enrollment.notificationToken);
  const request = { user: bob.id, notificationToken: enrollment.notificationToken };
  const received = (await post(undefined, 'notificationInbox', request)).data;
  assert.deepEqual(received, { items: [{ peer: alice.id, name: '甲', id: message.id, time: message.time }] });
  assert.equal((await post(undefined, 'notificationInbox', { ...request, user: alice.id })).ok, false);
  assert.equal((await post(undefined, 'notificationInbox', { ...request, notificationToken: 'f'.repeat(64) })).ok, false);
  assert.equal((await post(enrollment.notificationToken, 'messages', { peer: alice.id })).ok, false);
  assert.equal((await post(enrollment.notificationToken, 'locations', { teamPolicy: true })).ok, false);
  assert.equal((await bob.post('profile')).data.notificationDigest, undefined);
  const stored = db.tables.get('shantu-social-profiles').get(bob.id);
  assert.match(stored.notificationDigest, /^[0-9a-f]{64}$/);
  assert.notEqual(stored.notificationDigest, enrollment.notificationToken);
});

test('a failed message commit leaves neither history nor inbox metadata', async context => {
  const { db, user, connect } = fixture();
  const alice = await user('甲');
  const bob = await user('乙');
  await connect(alice, bob);
  const startTransaction = db.startTransaction;
  const forced = context.mock.method(db, 'startTransaction', async () => ({
    ...await startTransaction(),
    async commit() { throw new Error('transaction commit failed'); },
  }));
  const send = { peer: bob.id, text: '提交失败', nonce: 'inbox-fail' };
  assert.equal((await alice.post('send', send)).ok, false);
  assert.deepEqual((await bob.post('inbox')).data.items, []);
  assert.deepEqual((await bob.post('messages', { peer: alice.id })).data.messages, []);
  forced.mock.restore();
  const sent = (await alice.post('send', send)).data;
  assert.equal((await bob.post('inbox')).data.items[0].id, sent.id);
});

test('route messages preserve bounded segments and use the same friendship and idempotency checks', async () => {
  const { user, connect } = fixture();
  const alice = await user('甲');
  const bob = await user('乙');
  const stranger = await user('丙');
  await connect(alice, bob);
  const route = {
    name: '山路',
    coordinates: Array.from({ length: 512 }, (_, index) => [103.757229123 + index / 10000000, 31.688641256]),
    breaks: [256],
  };
  const send = { peer: bob.id, nonce: 'route-001', kind: 'route', route };
  assert.equal((await stranger.post('send', send)).ok, false);
  assert.equal((await alice.post('send', { ...send, route: { ...route, breaks: [256, 256] } })).ok, false);
  assert.equal((await alice.post('send', { ...send, route: { ...route, coordinates: [[181, 0], [180, 0]] } })).ok, false);
  assert.equal((await alice.post('send', { ...send, route: { ...route, coordinates: [...route.coordinates, [0, 0]] } })).ok, false);
  const message = (await alice.post('send', send)).data;
  assert.equal(message.kind, 'route');
  assert.equal(message.text, '');
  assert.deepEqual(message.route, route);
  assert.deepEqual((await alice.post('send', send)).data, message);
  assert.equal((await alice.post('send', { ...send, route: { ...route, breaks: [50] } })).ok, false);
  assert.deepEqual((await bob.post('messages', { peer: alice.id })).data.messages, [message]);
  assert.deepEqual((await bob.post('inbox')).data.items, [
    { peer: alice.id, name: '甲', id: message.id, time: message.time },
  ]);
});

test('shared GPS respects explicit consent, expiry, source, accuracy and stale fixes', async context => {
  let now = Date.now();
  context.mock.method(Date, 'now', () => now);
  const { user, connect } = fixture();
  const alice = await user('甲');
  const bob = await user('乙');
  const outsider = await user('丙');
  await connect(alice, bob);
  await connect(alice, outsider);
  await alice.post('teamInvite', { peer: bob.id });
  const { teamId } = (await bob.post('teamJoin', { peer: alice.id })).data;
  const fix = { lng: 103.2, lat: 31.34, time: now - 1000 };
  const initial = (await alice.post('locations', { teamPolicy: true })).data;
  assert.equal(initial.enabled, false);
  assert.equal(initial.myFixTime, null);
  assert.equal(initial.grantToken, null);
  assert.equal((await alice.post('locations', { teamPolicy: true, teamId, enabled: true })).ok, false);
  assert.equal((await alice.post('locations', {
    teamPolicy: true, teamId, enabled: true, consentVersion: 1, consentNonce: 'stale',
  })).ok, false);
  const grant = await enableLocation(alice, teamId);
  assert.equal((await gps(alice, grant, { ...fix, time: now + 20000 })).ok, false);
  assert.equal((await gps(alice, grant, { ...fix, accuracy: 5001 })).ok, false);
  assert.equal((await gps(alice, grant, fix, { source: 'map' })).ok, false);
  assert.equal((await gps(alice, grant, { ...fix, accuracy: 30 })).data.myFixTime, fix.time);
  assert.deepEqual((await bob.post('locations')).data.locations, [
    { id: alice.id, name: '甲', ...fix, expiresAt: fix.time + 4 * 60 * 60 * 1000 },
  ]);
  assert.deepEqual((await outsider.post('locations')).data.locations, []);

  now += 60000;
  assert.equal((await gps(alice, grant, { ...fix, lat: 30, time: fix.time - 1 })).data.myFixTime, fix.time);
  assert.equal((await bob.post('locations')).data.locations[0].lat, fix.lat);
  now += 4 * 60 * 60 * 1000;
  assert.deepEqual((await bob.post('locations')).data.locations, []);
  const renewed = (await gps(alice, grant, { ...fix, time: now }, { uploadOnly: true })).data;
  assert.deepEqual(Object.keys(renewed).sort(), ['enabled', 'expiresAt', 'grantToken', 'myFixTime', 'teamId']);
  assert.equal(renewed.myFixTime, now);
  assert.equal(renewed.grantToken, grant.grantToken);
  assert.equal(renewed.expiresAt, now + 4 * 60 * 60 * 1000);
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
  const authorized = await enableLocation(alice, teamId);
  assert.deepEqual(authorized.shareWith, [bob.id]);
  assert.ok(authorized.expiresAt > Date.now());
  assert.deepEqual((await alice.post('locations', { teamPolicy: true })).data.shareWith, [bob.id]);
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
  assert.equal((await alice.post('send', { peer: carol.id, text: '当前队友', nonce: 'nonce000' })).ok, true);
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

test('legacy per-recipient and default-on rows remain off, while fresh explicit sharing reaches later teammates', async () => {
  const { db, user, connect } = fixture();
  const alice = await user('甲');
  const bob = await user('乙');
  const carol = await user('丙');
  const stranger = await user('丁');
  await connect(alice, bob);
  await connect(bob, carol);
  await alice.post('teamInvite', { peer: bob.id });
  const { teamId } = (await bob.post('teamJoin', { peer: alice.id })).data;
  const fix = { lng: 103.2, lat: 31.34, time: Date.now() };
  const legacy = {
    _id: alice.id, recipients: [bob.id], fix, expiresAt: String(Date.now() + 1000000).padStart(16, '0'),
  };
  await db.collection('shantu-social-locations').add(legacy);
  const oldGrant = 'c'.repeat(32);
  const owner = db.tables.get('shantu-social-team-members').get(alice.id);
  const peer = db.tables.get('shantu-social-team-members').get(bob.id);
  await db.collection('shantu-social-team-locations').add({
    ...legacy, teamId, sharerToken: owner.token, recipientTokens: { [bob.id]: peer.token },
    enabled: true, grantToken: oldGrant, stoppedAt: 0,
  });
  assert.equal((await alice.post('locations', { teamPolicy: true })).data.enabled, false);
  assert.deepEqual((await bob.post('locations')).data.locations, []);
  assert.equal((await alice.post('locations', { shareWith: [bob.id], teamId, fix })).code, 'LOCATION_GRANT_INACTIVE');
  assert.equal((await alice.post('locations', { fix })).code, 'LOCATION_GRANT_INACTIVE');
  assert.equal((await gps(alice, { teamId, grantToken: oldGrant }, fix)).code, 'LOCATION_GRANT_INACTIVE');
  const grant = await enableLocation(alice, teamId);
  assert.notEqual(grant.grantToken, oldGrant);
  assert.equal(grant.myFixTime, null);
  assert.deepEqual((await bob.post('locations')).data.locations, []);
  assert.ok((await gps(alice, grant, fix)).ok);
  await bob.post('teamInvite', { peer: carol.id });
  await carol.post('teamJoin', { peer: bob.id });
  assert.deepEqual((await carol.post('locations')).data.locations.map(location => location.id), [alice.id]);
  assert.deepEqual((await stranger.post('locations')).data.locations, []);
  assert.deepEqual(db.tables.get('shantu-social-locations').get(alice.id), legacy);
});

test('close and team rejoin revoke uploads and old affirmative requests cannot reopen sharing', async () => {
  const { user, connect } = fixture();
  const alice = await user('甲');
  const bob = await user('乙');
  await connect(alice, bob);
  await alice.post('teamInvite', { peer: bob.id });
  const { teamId } = (await bob.post('teamJoin', { peer: alice.id })).data;
  const initial = (await alice.post('locations', { teamPolicy: true })).data;
  const enable = { teamPolicy: true, teamId, enabled: true, consentVersion: 1, consentNonce: initial.consentNonce };
  const grant = (await alice.post('locations', enable)).data;
  assert.equal((await alice.post('locations', enable)).data.grantToken, grant.grantToken);
  const fix = { lng: 103.2, lat: 31.34, time: Date.now() };
  assert.ok((await gps(alice, grant, fix)).ok);
  const closed = (await alice.post('locations', { teamPolicy: true, enabled: false })).data;
  assert.equal(closed.myFixTime, null);
  assert.notEqual(closed.consentNonce, initial.consentNonce);
  assert.equal((await alice.post('locations', enable)).ok, false);
  assert.equal((await gps(alice, grant, fix)).code, 'LOCATION_GRANT_INACTIVE');
  assert.deepEqual((await bob.post('locations')).data.locations, []);

  const second = await enableLocation(alice, teamId);
  assert.ok((await gps(alice, second, fix)).ok);
  await alice.post('teamLeave');
  assert.equal((await alice.post('locations', { teamPolicy: true })).data.enabled, false);
  assert.deepEqual((await bob.post('locations')).data.locations, []);
  await bob.post('teamInvite', { peer: alice.id });
  assert.equal((await alice.post('teamJoin', { peer: bob.id })).data.teamId, teamId);
  const rejoined = (await alice.post('locations', { teamPolicy: true })).data;
  assert.equal(rejoined.enabled, false);
  assert.equal(rejoined.grantToken, null);
  assert.notEqual(rejoined.consentNonce, second.consentNonce);
  assert.equal((await alice.post('locations', { ...enable, consentNonce: second.consentNonce })).ok, false);
  assert.equal((await gps(alice, second, fix)).code, 'LOCATION_GRANT_INACTIVE');
  assert.deepEqual((await bob.post('locations')).data.locations, []);
});

test('team room pagination and unread exclude history before joining or after leaving', async () => {
  const { user, connect, post } = fixture();
  const alice = await user('甲');
  const bob = await user('乙');
  const carol = await user('丙');
  const outsider = await user('丁');
  await connect(alice, bob);
  await connect(bob, carol);
  const { teamId } = (await alice.post('teamInvite', { peer: bob.id })).data;
  const pending = (await bob.post('inbox')).data.teamInvites[0];
  assert.deepEqual([pending.peer, pending.name], [alice.id, alice.name]);
  assert.equal((await bob.post('inbox')).data.teamInvites[0].id, pending.id);
  assert.equal((await outsider.post('teamMessages', { teamId })).ok, false);
  assert.equal((await bob.post('teamMessages', { teamId })).ok, false);
  const hidden = (await alice.post('teamSend', { teamId, text: '入队前秘密', nonce: 'room-001' })).data;
  await bob.post('teamJoin', { peer: alice.id });
  assert.deepEqual((await bob.post('teamMessages', { teamId })).data.messages, []);
  assert.equal((await bob.post('inbox')).data.team, undefined);
  assert.equal((await bob.post('inbox')).data.teamInvites, undefined);
  assert.equal((await bob.post('teamMessages', { teamId, before: hidden.id })).ok, false);
  const send = { teamId, text: '入队后消息', nonce: 'room-002' };
  const first = (await alice.post('teamSend', send)).data;
  assert.equal(first.fromName, '甲');
  assert.deepEqual((await alice.post('teamSend', send)).data, first);
  assert.equal((await alice.post('teamSend', { ...send, text: '抢占 nonce' })).ok, false);
  const { notificationToken } = (await bob.post('inbox', { notificationAccess: true })).data;
  assert.match(notificationToken, /^[0-9a-f]{64}$/);
  const reply = (await bob.post('teamSend', { teamId, text: '自己的回复', nonce: 'room-003' })).data;
  assert.equal((await bob.post('inbox')).data.team.id, first.id);
  assert.equal((await alice.post('inbox')).data.team.id, reply.id);
  for (let i = 0; i < 31; i++) {
    assert.equal((await alice.post('teamSend', { teamId, text: '翻页', nonce: 'room-page-' + i })).ok, true);
  }
  const page = (await bob.post('teamMessages', { teamId })).data;
  assert.equal(page.messages.length, 30);
  assert.equal(page.more, true);
  const earlier = (await bob.post('teamMessages', { teamId, before: page.messages[0].id })).data;
  assert.equal(earlier.more, false);
  assert.equal(earlier.messages.length, 3);
  assert.equal(earlier.messages[0].id, first.id);
  const mobileNotice = (await post(undefined, 'notificationInbox', { user: bob.id, notificationToken })).data;
  assert.equal(mobileNotice.team.id, page.messages.at(-1).id);
  assert.equal(mobileNotice.team.teamId, teamId);
  await bob.post('teamLeave');
  assert.equal((await bob.post('teamSend', { teamId, text: '退队发送', nonce: 'room-004' })).ok, false);
  assert.equal((await bob.post('teamMessages', { teamId })).ok, false);
  assert.equal((await bob.post('inbox')).data.team, undefined);
  await alice.post('teamInvite', { peer: bob.id });
  await bob.post('teamJoin', { peer: alice.id });
  assert.deepEqual((await bob.post('teamMessages', { teamId })).data.messages, []);
});

test('teammate private chats and notification recents require a current team unless they are friends', async () => {
  const { user, connect, post } = fixture();
  const alice = await user('甲');
  const bob = await user('乙');
  const carol = await user('丙');
  await connect(alice, bob);
  await connect(bob, carol);
  await alice.post('teamInvite', { peer: bob.id });
  const { teamId } = (await bob.post('teamJoin', { peer: alice.id })).data;
  await bob.post('teamInvite', { peer: carol.id });
  await carol.post('teamJoin', { peer: bob.id });
  const privateMessage = (await alice.post('send', { peer: carol.id, text: '同队私信', nonce: 'direct-1' })).data;
  const roomMessage = (await alice.post('teamSend', { teamId, text: '队伍消息', nonce: 'room-yes' })).data;
  const friendMessage = (await bob.post('send', { peer: carol.id, text: '好友私信', nonce: 'direct-2' })).data;
  const { notificationToken } = (await carol.post('inbox', { notificationAccess: true })).data;
  const notification = () => post(undefined, 'notificationInbox', { user: carol.id, notificationToken });
  const before = (await notification()).data;
  assert.equal(before.items.find(item => item.id === privateMessage.id).teamId, teamId);
  assert.equal(before.items.find(item => item.id === friendMessage.id).teamId, undefined);
  assert.equal(before.team.id, roomMessage.id);
  assert.deepEqual((await carol.post('messages', { peer: alice.id })).data.messages, [privateMessage]);
  await carol.post('teamLeave');
  assert.equal((await carol.post('messages', { peer: alice.id })).ok, false);
  const after = (await notification()).data;
  assert.deepEqual(after.items.map(item => item.id), [friendMessage.id]);
  assert.equal(after.team, undefined);
  assert.deepEqual((await carol.post('messages', { peer: bob.id })).data.messages, [friendMessage]);
});

test('a stale join sequence or missing legacy room marker cannot expose an earlier room message', async context => {
  let now = Date.now();
  context.mock.method(Date, 'now', () => now);
  const { db, user, connect } = fixture();
  const alice = await user('甲');
  const bob = await user('乙');
  await connect(alice, bob);
  const { teamId } = (await alice.post('teamInvite', { peer: bob.id })).data;
  const earlier = (await alice.post('teamSend', { teamId, text: '较早', nonce: 'old-room' })).data;
  now += 1000;
  await bob.post('teamJoin', { peer: alice.id });
  const member = db.tables.get('shantu-social-team-members').get(bob.id);
  member.chatAfter = 0;
  assert.deepEqual((await bob.post('teamMessages', { teamId })).data.messages, []);
  assert.equal((await bob.post('teamMessages', { teamId, before: earlier.id })).ok, false);
  assert.equal((await bob.post('inbox')).data.team, undefined);
  delete member.chatJoinedAt;
  delete member.chatAfter;
  assert.deepEqual((await bob.post('teamMessages', { teamId })).data.messages, []);
  now += 1000;
  const newMessage = (await alice.post('teamSend', { teamId, text: '正常加入后', nonce: 'new-room' })).data;
  assert.deepEqual((await bob.post('teamMessages', { teamId })).data.messages, [newMessage]);
  assert.equal((await bob.post('inbox')).data.team.id, newMessage.id);
});
