import test from 'node:test';
import assert from 'node:assert/strict';
import {guideMapBounds, validateGuidePixels} from '../modules/routeShare/guideBaseMap.ts';

test('guide image includes a single location and uses the short extent across the dateline',()=>{
  const single=guideMapBounds([[104,30]]);
  assert.deepEqual(single,[[104,30],[104,30]]);
  const [west,east]=guideMapBounds([[179,25],[-179,28],[-179.5,21]]);
  assert.equal(east[0]-west[0],2);
  assert.equal(west[1],21);
  assert.equal(east[1],28);
  assert.throws(()=>guideMapBounds([[181,30]]));
});

test('guide image rejects unusable screen coordinates instead of shifting a marker',()=>{
  assert.doesNotThrow(()=>validateGuidePixels([{x:600,y:620},{x:84,y:1150}]));
  for(const p of [{x:0,y:200},{x:Infinity,y:80},{x:72,y:NaN},{x:500,y:1260}]) {
    assert.throws(()=>validateGuidePixels([p]));
  }
});
