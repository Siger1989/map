import assert from 'node:assert/strict';
import { test } from 'node:test';
import { teamAvatarInitial, teamAvatarSource } from '../modules/annotations/teamAvatar.ts';

test('teammate pin fallback handles names and Unicode without splitting a code point', () => {
  assert.equal(teamAvatarInitial('  山兔 '), '山');
  assert.equal(teamAvatarInitial('🧗 Ridge'), '🧗');
  assert.equal(teamAvatarInitial('  '), '山');
});

test('teammate pin accepts bounded inline JPEGs and rejects URL and markup sources', () => {
  const jpeg = 'data:image/jpeg;base64,/9j/2Q==';
  assert.equal(teamAvatarSource(jpeg), jpeg);
  assert.equal(teamAvatarSource(''), undefined);
  assert.equal(teamAvatarSource('https://example.invalid/avatar.jpeg'), undefined);
  assert.equal(teamAvatarSource('data:image/svg+xml;base64,PHN2Zz4='), undefined);
  assert.equal(teamAvatarSource('data:image/jpeg;base64,' + 'a'.repeat(16385)), undefined);
});
