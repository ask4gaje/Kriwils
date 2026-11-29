// Pure helpers for quiz input and answer state. Kept free of React so they can be unit-tested.

// Matches the alphabet the service uses for join codes (no I or O).
const JOIN_CODE = /^[A-HJ-NP-Z2-9]{6}$/;

export function normalizeJoinCode(raw: string): string {
  return raw.replace(/\s+/g, '').toUpperCase();
}

export function isValidJoinCode(code: string): boolean {
  return JOIN_CODE.test(code);
}

export function isValidParticipantName(name: string): boolean {
  const n = name.trim().length;
  return n >= 1 && n <= 40;
}

// Answers keyed by question id. A question is answered when it has a chosen option.
export type AnswerMap = Record<string, number>;

export function answeredCount(answers: AnswerMap): number {
  return Object.keys(answers).length;
}

export function toSubmitAnswers(
  answers: AnswerMap,
): { question_id: string; option_index: number }[] {
  return Object.entries(answers).map(([question_id, option_index]) => ({
    question_id,
    option_index,
  }));
}

export function percent(score: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((score * 100) / total);
}
