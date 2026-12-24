import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCenterSquareCrop,
  estimateDataUrlBytes,
  isSafeAvatarPhotoDataUrl,
  normalizeRotationDeg,
} from './photoAvatar.ts';

test('computeCenterSquareCrop centers landscape, portrait, and square images', () => {
  assert.deepEqual(computeCenterSquareCrop(1200, 800), { sx: 200, sy: 0, size: 800 });
  assert.deepEqual(computeCenterSquareCrop(600, 1000), { sx: 0, sy: 200, size: 600 });
  assert.deepEqual(computeCenterSquareCrop(512, 512), { sx: 0, sy: 0, size: 512 });
  assert.deepEqual(computeCenterSquareCrop(0, -10), { sx: 0, sy: 0, size: 1 });
});

test('isSafeAvatarPhotoDataUrl accepts raster base64 data URLs and blocks unsafe inputs', () => {
  const tinyPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const tinyWebp = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
  const tinyJpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAA==';

  assert.equal(isSafeAvatarPhotoDataUrl(tinyPng), true);
  assert.equal(isSafeAvatarPhotoDataUrl(tinyWebp), true);
  assert.equal(isSafeAvatarPhotoDataUrl(tinyJpeg), true);

  assert.equal(isSafeAvatarPhotoDataUrl('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='), false);
  assert.equal(isSafeAvatarPhotoDataUrl('https://evil.example/a.png'), false);
  assert.equal(isSafeAvatarPhotoDataUrl('javascript:alert(1)'), false);
  assert.equal(isSafeAvatarPhotoDataUrl('data:image/png;base64,<script>'), false);
  assert.equal(isSafeAvatarPhotoDataUrl(''), false);
  assert.equal(isSafeAvatarPhotoDataUrl('data:image/jpeg;base64,' + 'A'.repeat(130_000)), false);
});

test('normalizeRotationDeg and estimateDataUrlBytes behave deterministically', () => {
  assert.equal(normalizeRotationDeg(90), 90);
  assert.equal(normalizeRotationDeg(450), 90);
  assert.equal(normalizeRotationDeg(-90), 270);
  assert.equal(normalizeRotationDeg(360), 0);

  assert.equal(estimateDataUrlBytes('data:image/png;base64,AAAA'), 3);
  assert.equal(estimateDataUrlBytes('data:image/png;base64,AAA='), 2);
  assert.equal(estimateDataUrlBytes('data:image/png;base64,AA=='), 1);
  assert.equal(estimateDataUrlBytes('invalid'), 0);
});
