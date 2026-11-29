import test from 'node:test';
import assert from 'node:assert/strict';
import {detectTier,resolveTier,storedGraphicsChoice,qualityTiers} from '../public/graphics-quality.js';

test('auto graphics picks a tier from the hardware the browser reports', () => {
  assert.equal(detectTier({cores:8,memory:8,coarse:false,gpu:'Google SwiftShader'}),'low');
  assert.equal(detectTier({cores:8,memory:8,coarse:true,gpu:'Apple GPU'}),'low');
  assert.equal(detectTier({cores:4,memory:8,coarse:false,gpu:'NVIDIA GeForce RTX 3060'}),'low');
  assert.equal(detectTier({cores:12,memory:16,coarse:false,gpu:'ANGLE (NVIDIA GeForce RTX 3060)'}),'high');
  assert.equal(detectTier({cores:8,memory:8,coarse:false,gpu:'ANGLE (Intel(R) UHD Graphics 620)'}),'medium');
});

test('medium keeps the renderer cost the game shipped with', () => {
  assert.deepEqual(qualityTiers.medium,{pixelRatio:1.5,shadowSize:1024,antialias:true});
  assert.equal(resolveTier('high',()=>'low'),'high');
  assert.equal(resolveTier('auto',()=>'low'),'low');
  assert.equal(storedGraphicsChoice({getItem:()=>'bogus'}),'auto');
  assert.equal(storedGraphicsChoice({getItem:()=>{throw new Error('blocked');}}),'auto');
});
