import type { Difficulty, QuestionData } from '../../../shared/types.ts';

export type QuestionTuple = readonly [
  difficulty: Difficulty,
  prompt: string,
  choices: readonly [string, string, string, string],
  correctIndex: 0 | 1 | 2 | 3,
  explanation: string,
];

/**
 * Deterministic hash used to spread correctIndex evenly across A/B/C/D
 * while keeping stable question objects across server restarts.
 */
function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mix32(x: number): number {
  let h = x >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return h >>> 0;
}

export function seededShuffle<T>(items: readonly T[], seedKey: string): T[] {
  const arr = [...items];
  let s = stableHash(seedKey);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    s = (s + 0x9e3779b9) >>> 0;
    const j = mix32(s) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function makeMcqQuestion(
  id: string,
  themeId: string,
  difficulty: Difficulty,
  prompt: string,
  correctAnswer: string,
  distractors: readonly string[],
  explanation: string
): QuestionData {
  const uniqueDistractors = Array.from(new Set(distractors)).filter((d) => d !== correctAnswer);
  if (uniqueDistractors.length < 3) {
    throw new Error(`Not enough distractors for ${id}: ${prompt}`);
  }
  const chosenDistractors = seededShuffle(uniqueDistractors, `${id}:dist`).slice(0, 3);
  const allChoices = seededShuffle([correctAnswer, ...chosenDistractors], `${id}:order`);
  const correctIndex = allChoices.indexOf(correctAnswer);
  if (correctIndex < 0 || correctIndex > 3) {
    throw new Error(`Invalid correctIndex for ${id}: ${prompt}`);
  }
  return {
    id,
    themeId,
    difficulty,
    prompt,
    choices: allChoices as [string, string, string, string],
    correctIndex: correctIndex as 0 | 1 | 2 | 3,
    explanation,
  };
}

export function buildQuestions(
  themeId: string,
  prefix: string,
  tuples: readonly QuestionTuple[]
): QuestionData[] {
  return tuples.map(([difficulty, prompt, choices, correctIndex, explanation], idx) => {
    const id = `${prefix}-${idx + 1}`;
    const correctAnswer = choices[correctIndex];
    const rotated = seededShuffle(choices, `${id}:opt`);
    const nextIndex = rotated.indexOf(correctAnswer);
    if (nextIndex < 0 || nextIndex > 3) {
      throw new Error(`Invalid correctIndex for ${id}: ${prompt}`);
    }
    return {
      id,
      themeId,
      difficulty,
      prompt,
      choices: rotated as [string, string, string, string],
      correctIndex: nextIndex as 0 | 1 | 2 | 3,
      explanation,
    };
  });
}
