/**
 * Pure vector similarity utilities for semantic and multimodal search ranking.
 */

export interface SemanticCandidate<T = unknown> {
  id: string;
  title: string;
  text: string;
  meta?: T;
}

export interface RankedSemanticMatch<T = unknown> {
  id: string;
  title: string;
  score: number;
  meta?: T;
}

export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) {
    return 0;
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i += 1) {
    const valA = a[i];
    const valB = b[i];
    dot += valA * valB;
    normA += valA * valA;
    normB += valB * valB;
  }

  if (normA === 0 || normB === 0) {
    return 0;
  }

  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function rankByCosineSimilarity<T>(
  queryVector: readonly number[],
  candidates: Array<{
    id: string;
    title: string;
    vector: readonly number[];
    meta?: T;
  }>,
  limit = 10,
): RankedSemanticMatch<T>[] {
  return candidates
    .map((candidate) => ({
      id: candidate.id,
      title: candidate.title,
      score: Number(cosineSimilarity(queryVector, candidate.vector).toFixed(4)),
      meta: candidate.meta,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(0, limit));
}
