'use strict';

const MAX_BYTES = 12 * 1024;
const MAX_EDGE = 128;
const PREFIX = 'data:image/jpeg;base64,';

function inspectJpeg(bytes) {
  if (bytes.length < 4 || bytes.readUInt16BE(0) !== 0xffd8) return false;
  let position = 2;
  let frame = false;
  let scan = false;
  while (position < bytes.length) {
    if (bytes[position++] !== 0xff) return false;
    while (bytes[position] === 0xff) position++;
    const marker = bytes[position++];
    if (marker === 0xd9) return scan && position === bytes.length;
    if (position + 2 > bytes.length || marker < 0xc0 || marker === 0xd8 ||
      (marker >= 0xd0 && marker <= 0xd7)) return false;
    const length = bytes.readUInt16BE(position);
    const next = position + length;
    if (length < 2 || next > bytes.length) return false;
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      if (frame || ![0xc0, 0xc1, 0xc2].includes(marker) || length < 11 || bytes[position + 2] !== 8) return false;
      const height = bytes.readUInt16BE(position + 3);
      const width = bytes.readUInt16BE(position + 5);
      const components = bytes[position + 7];
      if (!height || !width || width > MAX_EDGE || height > MAX_EDGE ||
        ![1, 3].includes(components) || length !== 8 + 3 * components) return false;
      frame = true;
    }
    position = next;
    if (marker === 0xda) {
      if (!frame || length < 8) return false;
      scan = true;
      // Skip compressed scan data and escaped or restart markers.
      while (position < bytes.length) {
        if (bytes[position] !== 0xff) {
          position++;
          continue;
        }
        const code = bytes[position + 1];
        if (code !== 0 && !(code >= 0xd0 && code <= 0xd7)) break;
        position += 2;
      }
    }
  }
  return false;
}

function validAvatar(value) {
  if (value === '') return true;
  if (typeof value !== 'string' || !value.startsWith(PREFIX) ||
    value.length > PREFIX.length + Math.ceil(MAX_BYTES / 3) * 4) return false;
  const encoded = value.slice(PREFIX.length);
  const bytes = Buffer.from(encoded, 'base64');
  return bytes.length <= MAX_BYTES && bytes.toString('base64') === encoded && inspectJpeg(bytes);
}

function publicProfile({ id, name, avatar }) {
  return avatar ? { id, name, avatar } : { id, name };
}

exports.validAvatar = validAvatar;
exports.publicProfile = publicProfile;
