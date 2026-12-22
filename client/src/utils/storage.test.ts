import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isAiStudioPreviewOrigin,
  normalizePublicBaseUrl,
  resolveShareBaseUrl,
} from './storage.ts';

test('normalizePublicBaseUrl rejects numeric strings coerced to octal IPv4 like 060626 -> 0.0.97.150', () => {
  assert.equal(normalizePublicBaseUrl('060626'), null);
  assert.equal(normalizePublicBaseUrl('https://060626'), null);
  assert.equal(normalizePublicBaseUrl('http://060626'), null);
  assert.equal(normalizePublicBaseUrl('0.0.97.150'), null);
  assert.equal(normalizePublicBaseUrl('https://0.0.97.150'), null);
  assert.equal(normalizePublicBaseUrl('https://0.0.97.150/inviter?code=RZPV74'), null);
  assert.equal(normalizePublicBaseUrl('123456'), null);
  assert.equal(normalizePublicBaseUrl('http://0.0.0.0'), null);
  assert.equal(normalizePublicBaseUrl('http://127.0.0.1:3000'), null);
  assert.equal(normalizePublicBaseUrl('ftp://quizz-noell.netlify.app'), null);
  assert.equal(normalizePublicBaseUrl(''), null);
});

test('normalizePublicBaseUrl accepts real domains and localhost', () => {
  assert.equal(
    normalizePublicBaseUrl('https://quizz-noell.netlify.app'),
    'https://quizz-noell.netlify.app'
  );
  assert.equal(
    normalizePublicBaseUrl('https://quizz-noell.netlify.app/maitre?x=1'),
    'https://quizz-noell.netlify.app'
  );
  assert.equal(
    normalizePublicBaseUrl('quizz-noell.netlify.app'),
    'https://quizz-noell.netlify.app'
  );
  assert.equal(
    normalizePublicBaseUrl('http://localhost:3000'),
    'http://localhost:3000'
  );
});

test('resolveShareBaseUrl ignores corrupted env var 060626 and trusts live Netlify origin', () => {
  assert.equal(
    resolveShareBaseUrl({
      browserOrigin: 'https://quizz-noell.netlify.app',
      envPublicUrl: '060626',
      customPublicUrl: 'https://0.0.97.150',
    }),
    'https://quizz-noell.netlify.app'
  );
});

test('resolveShareBaseUrl never emits AI Studio preview origin or 0.0.97.150', () => {
  const preview = 'https://ais-dev-uwb45cyyz25xlzkorpvcwy-22794228774.europe-west1.run.app';
  assert.equal(isAiStudioPreviewOrigin(preview), true);
  assert.equal(
    resolveShareBaseUrl({
      browserOrigin: preview,
      envPublicUrl: '060626',
      customPublicUrl: '',
    }),
    ''
  );
  assert.equal(
    resolveShareBaseUrl({
      browserOrigin: preview,
      envPublicUrl: 'https://quizz-noell.netlify.app',
      customPublicUrl: '',
    }),
    'https://quizz-noell.netlify.app'
  );
  assert.equal(
    resolveShareBaseUrl({
      browserOrigin: preview,
      envPublicUrl: preview,
      customPublicUrl: 'https://quizz-noell.netlify.app',
    }),
    'https://quizz-noell.netlify.app'
  );
});
