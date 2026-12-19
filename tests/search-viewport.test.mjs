import test from 'node:test';
import assert from 'node:assert/strict';
import { floatingGeometry, searchViewport } from '../modules/input/floatingGeometry.ts';
test('suggestions remain above keyboard, including scrolled visual viewport and narrow screens', () => {
  for (const viewport of [{top:0,left:0,width:412,height:480},{top:50,left:0,width:360,height:320},{top:0,left:0,width:266,height:280}]) {
    for (const y of [40,140,240,viewport.top+viewport.height-45]) {
      const anchor={left:80,width:220,top:y,bottom:y+36};
      const box=floatingGeometry(anchor,viewport);
      assert.ok(box.top>=viewport.top+4);
      assert.ok(box.top+box.maxHeight<=viewport.top+viewport.height-4);
      assert.ok(box.left+box.width<=viewport.left+viewport.width-4);
      assert.ok(box.maxHeight<=200);
      if(anchor.top>=viewport.top+4 && anchor.bottom<=viewport.top+viewport.height-4) assert.ok(box.top>=anchor.bottom || box.top+box.maxHeight<=anchor.top);
    }
  }
});

test('short-screen results use the full space above an input and avoid the reserved bottom navigation', () => {
  const box = floatingGeometry({left:48,width:180,top:242,bottom:274}, {top:0,left:0,width:390,height:426});
  assert.equal(box.maxHeight,200);
  assert.ok(box.top+box.maxHeight<=242);
  assert.ok(box.top+box.maxHeight<=422);
});

test('searchViewport uses the tightest visible height across visualViewport, innerHeight, and --shantu-visual-height', (t) => {
  const priorWindow = globalThis.window;
  const priorDocument = globalThis.document;
  const priorInnerHeight = globalThis.innerHeight;
  const priorInnerWidth = globalThis.innerWidth;
  t.after(() => {
    globalThis.window = priorWindow;
    globalThis.document = priorDocument;
    globalThis.innerHeight = priorInnerHeight;
    globalThis.innerWidth = priorInnerWidth;
  });
  globalThis.innerWidth = 390;
  globalThis.innerHeight = 815;
  globalThis.window = {
    innerWidth: 390,
    innerHeight: 815,
    visualViewport: { offsetTop: 0, offsetLeft: 0, width: 390, height: 480 },
  };
  globalThis.document = {
    documentElement: {
      style: { getPropertyValue: (prop) => (prop === '--shantu-visual-height' ? '435px' : '') },
    },
  };
  const vp = searchViewport();
  assert.equal(vp.height, 435);
  assert.equal(vp.width, 390);
});
