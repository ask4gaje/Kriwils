// Holds the attempt that is in progress and its result between screens. Never persisted.
import type { AttemptQuestion, AttemptStart, SubmitResult } from '@/api/endpoints';

interface Current {
  attempt: AttemptStart;
  participant: string;
}

let current: Current | null = null;
let lastResult: SubmitResult | null = null;
// Soal dari percobaan yang baru dikirim, supaya pembahasan bisa menampilkan teks jawaban.
let lastQuestions: AttemptQuestion[] | null = null;

export function setCurrentAttempt(value: Current): void {
  current = value;
  lastResult = null;
  lastQuestions = null;
}

export function getCurrentAttempt(): Current | null {
  return current;
}

export function setLastResult(result: SubmitResult): void {
  lastResult = result;
  lastQuestions = current?.attempt.questions ?? null;
}

export function getLastQuestions(): AttemptQuestion[] | null {
  return lastQuestions;
}

export function getLastResult(): SubmitResult | null {
  return lastResult;
}

export function clearAttempt(): void {
  current = null;
}
