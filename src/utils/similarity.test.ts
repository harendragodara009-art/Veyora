import test from 'node:test';
import assert from 'node:assert/strict';
import { cosineSimilarity, rankByCosineSimilarity } from './similarity';

test('cosineSimilarity returns 1 for identical vectors and 0 for orthogonal vectors', () => {
  assert.equal(Number(cosineSimilarity([1, 2, 3], [1, 2, 3]).toFixed(6)), 1);
  assert.equal(cosineSimilarity([1, 0, 0], [0, 1, 0]), 0);
  assert.equal(Number(cosineSimilarity([1, 0], [-1, 0]).toFixed(6)), -1);
});

test('cosineSimilarity handles zero and mismatched vectors safely', () => {
  assert.equal(cosineSimilarity([0, 0, 0], [1, 2, 3]), 0);
  assert.equal(cosineSimilarity([1, 2], [1, 2, 3]), 0);
  assert.equal(cosineSimilarity([], []), 0);
});

test('rankByCosineSimilarity sorts candidates descending and respects limit', () => {
  const ranked = rankByCosineSimilarity(
    [1, 0, 0],
    [
      { id: 'c', title: 'Orthogonal', vector: [0, 1, 0] },
      { id: 'a', title: 'Exact', vector: [2, 0, 0] },
      { id: 'b', title: 'Partial', vector: [0.8, 0.6, 0] },
    ],
    2,
  );

  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].id, 'a');
  assert.equal(ranked[0].score, 1);
  assert.equal(ranked[1].id, 'b');
  assert.equal(ranked[1].score, 0.8);
});
