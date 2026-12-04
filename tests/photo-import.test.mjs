import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';

const output = '.openai/photo-import-hook.mjs';
await build({
  entryPoints: ['modules/photos/import.ts'],
  bundle: true,
  packages: 'external',
  platform: 'node',
  format: 'esm',
  outfile: output,
  write: true,
});
const { readPhoto } = await import(`${pathToFileURL(process.cwd() + '/' + output).href}?test=${Date.now()}`);

function jpegHeader(width, height, orientation = 1) {
  const exif = new Uint8Array(32);
  exif.set([0x45, 0x78, 0x69, 0x66, 0, 0, 0x49, 0x49, 42, 0, 8, 0, 0, 0, 1, 0, 0x12, 1, 3, 0, 1, 0, 0, 0, orientation, 0, 0, 0, 0, 0, 0, 0]);
  const appLength = exif.length + 2;
  const sof = new Uint8Array([0xff, 0xc0, 0, 11, 8, height >> 8, height & 255, width >> 8, width & 255, 1, 1, 0x11, 0]);
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe1, appLength >> 8, appLength & 255, ...exif, ...sof, 0xff, 0xda, 0, 2, 0]);
}

function pngHeader(width, height) {
  const bytes = new Uint8Array(45);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(bytes.buffer).setUint32(16, width, false);
  new DataView(bytes.buffer).setUint32(20, height, false);
  bytes[24] = 8; bytes[25] = 2;
  bytes.set([0, 0, 0, 0, 0x49, 0x44, 0x41, 0x54, 0, 0, 0, 0], 33);
  return bytes;
}

function pngWithExif(width, height, orientation) {
  const ihdr = pngHeader(width, height).subarray(0, 33);
  const tiff = jpegHeader(1, 1, orientation).subarray(12, 38);
  const chunk = new Uint8Array(12 + tiff.length);
  new DataView(chunk.buffer).setUint32(0, tiff.length, false);
  chunk.set([0x65, 0x58, 0x49, 0x66], 4);
  chunk.set(tiff, 8);
  const idat = new Uint8Array([0, 0, 0, 0, 0x49, 0x44, 0x41, 0x54, 0, 0, 0, 0]);
  const result = new Uint8Array(ihdr.length + chunk.length + idat.length);
  result.set(ihdr); result.set(chunk, ihdr.length); result.set(idat, ihdr.length + chunk.length);
  return result;
}

test('large photos decode at the detail cap and publish preview before detail encoding finishes', async t => {
  const saved = new Map();
  for (const key of ['document', 'createImageBitmap']) saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
  t.after(() => {
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });

  let bitmapOptions;
  let closeCount = 0;
  globalThis.createImageBitmap = async (_file, options) => {
    bitmapOptions = options;
    return { width: 2560, height: 1920, close() { closeCount++; } };
  };
  const canvases = [], canvasInstances = [];
  globalThis.document = {
    createElement() {
      const canvas = { width: 0, height: 0, getContext: () => ({ drawImage() {} }), toBlob(callback) {
        canvases.push([this.width, this.height]);
        canvasInstances.push(this);
        const blob = new Blob(['image']);
        if (this.width <= 960) queueMicrotask(() => callback(blob));
        else setTimeout(() => callback(blob), 30);
      } };
      return canvas;
    },
  };

  const file = new File([jpegHeader(4000, 3000), new Uint8Array(3 * 1024 * 1024)], 'large.jpg', { type: 'image/jpeg' });
  let preview;
  let detailSettled = false;
  const result = readPhoto(file, () => {}, value => { preview = value; });
  result.then(() => { detailSettled = true; });
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.ok(preview instanceof Blob, 'the 960px preview is available while the detail encode is still pending');
  assert.equal(detailSettled, false);
  const draft = await result;
  assert.equal(bitmapOptions.imageOrientation, 'from-image');
  assert.equal(bitmapOptions.resizeWidth, 2560);
  assert.equal(bitmapOptions.resizeHeight, 1920);
  assert.equal(bitmapOptions.resizeQuality, 'low');
  assert.deepEqual(canvases, [[960, 720], [2560, 1920]], 'the preview encoding finishes before the deferred detail encoding');
  assert.equal(draft.preview, preview);
  assert.equal(closeCount, 1, 'the resized image bitmap is released');
  assert.ok(canvasInstances.every(canvas => canvas.width === 0 && canvas.height === 0), 'temporary canvas backing stores are released');
});

test('small photos keep native decode dimensions instead of being enlarged to the decoder target', async t => {
  const saved = new Map();
  for (const key of ['document', 'createImageBitmap']) saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
  t.after(() => {
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  let bitmapOptions;
  globalThis.createImageBitmap = async (_file, options) => {
    bitmapOptions = options;
    return { width: 800, height: 600, close() {} };
  };
  globalThis.document = { createElement: () => ({ width: 0, height: 0,
    getContext: () => ({ drawImage() {} }), toBlob: callback => queueMicrotask(() => callback(new Blob(['image']))) }) };
  const result = await readPhoto(new File([pngHeader(800, 600)], 'small.png', { type: 'image/png' }));
  assert.deepEqual(bitmapOptions, { imageOrientation: 'from-image' });
  assert.equal(result.detail.size > 0, true);
});

test('EXIF-rotated tall photos select decoder resize on the display long edge', async t => {
  const previous = new Map();
  for (const key of ['document', 'createImageBitmap']) previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
  t.after(() => {
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  const seen = [];
  globalThis.createImageBitmap = async (_file, options) => {
    seen.push(options);
    return { width: options.resizeWidth ? 2560 : 213, height: options.resizeWidth ? 213 : 2560, close() {} };
  };
  globalThis.document = { createElement: () => ({ width: 0, height: 0,
    getContext: () => ({ drawImage() {} }), toBlob: callback => queueMicrotask(() => callback(new Blob(['image']))) }) };
  for (const orientation of [6, 8]) {
    await readPhoto(new File([jpegHeader(1000, 12000, orientation)], `portrait-${orientation}.jpg`, { type: 'image/jpeg' }));
  }
  assert.deepEqual(seen.map(options => [options.resizeWidth, options.resizeHeight]), [[2560, 213], [2560, 213]]);
  assert.ok(seen.every(options => options.resizeQuality === 'low'));
});

test('WebP VP8X dimensions enable safe bounded decoder resize', async t => {
  const previous = new Map();
  for (const key of ['document', 'createImageBitmap']) previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
  t.after(() => {
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  let seen;
  globalThis.createImageBitmap = async (_file, options) => { seen = options; return { width: 2560, height: 1920, close() {} }; };
  globalThis.document = { createElement: () => ({ width: 0, height: 0,
    getContext: () => ({ drawImage() {} }), toBlob: callback => queueMicrotask(() => callback(new Blob(['image']))) }) };
  const webp = new Uint8Array(30);
  webp.set([...new TextEncoder().encode('RIFF'), 22, 0, 0, 0, ...new TextEncoder().encode('WEBPVP8X'), 10, 0, 0, 0]);
  webp[24] = 0x9f; webp[25] = 0x0f; webp[26] = 0; // 4000px - 1
  webp[27] = 0xb7; webp[28] = 0x0b; webp[29] = 0; // 3000px - 1
  await readPhoto(new File([webp], 'large.webp', { type: 'image/webp' }));
  assert.equal(seen.resizeWidth, 2560);
  assert.equal(seen.resizeHeight, 1920);
});

test('PNG eXIf rotation is parsed before selecting the bounded resize edge', async t => {
  const previous = new Map();
  for (const key of ['document', 'createImageBitmap']) previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
  t.after(() => {
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  let seen;
  globalThis.createImageBitmap = async (_file, options) => { seen = options; return { width: 2560, height: 213, close() {} }; };
  globalThis.document = { createElement: () => ({ width: 0, height: 0,
    getContext: () => ({ drawImage() {} }), toBlob: callback => queueMicrotask(() => callback(new Blob(['image']))) }) };
  await readPhoto(new File([pngWithExif(1000, 12000, 6)], 'rotated.png', { type: 'image/png' }));
  assert.equal(seen.resizeWidth, 2560);
  assert.equal(seen.resizeHeight, 213);
});

test('unknown image headers fall back to the browser native-size decode', async t => {
  const previous = new Map();
  for (const key of ['document', 'createImageBitmap']) previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
  t.after(() => {
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  let seen;
  globalThis.createImageBitmap = async (_file, options) => { seen = options; return { width: 3200, height: 2400, close() {} }; };
  globalThis.document = { createElement: () => ({ width: 0, height: 0,
    getContext: () => ({ drawImage() {} }), toBlob: callback => queueMicrotask(() => callback(new Blob(['image']))) }) };
  await readPhoto(new File(['unknown'], 'unknown.heic', { type: 'image/heic' }));
  assert.deepEqual(seen, { imageOrientation: 'from-image' });
});
