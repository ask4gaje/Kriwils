import { api, bearer, call, type Envelope } from './client';

export interface Tokens {
  access_token: string;
  refresh_token: string;
  token_type: 'Bearer';
  expires_in: number;
  user: { display_name: string };
}

export interface Profile {
  email: string;
  display_name: string;
  created_at: string;
  is_admin: boolean;
}

export type Difficulty = 'easy' | 'medium' | 'hard';
export type Visibility = 'private' | 'unlisted' | 'public';
export type QuizStatus = 'pending' | 'completed' | 'failed';

export interface QuizView {
  id: string;
  status: QuizStatus;
  client_ref: string | null;
  title: string;
  question_count: number;
  difficulty: Difficulty;
  version: number;
  visibility: Visibility;
  show_answers?: boolean;
  max_attempts?: number;
  join_code?: string;
  error?: string;
}

export interface JoinInfo {
  quiz_id: string;
  title: string;
  question_count: number;
  difficulty: Difficulty;
  status: QuizStatus;
}

export interface AttemptQuestion {
  id: string;
  text: string;
  options: string[];
}

export interface AttemptStart {
  attempt_id: string;
  quiz_id: string;
  questions: AttemptQuestion[];
  expires_at: string;
}

export interface Review {
  question_id: string;
  chosen_index: number;
  correct_index: number;
  explanation: string;
}

export interface SubmitResult {
  attempt_id: string;
  score: number;
  total: number;
  review: Review[];
}

export interface MyQuizItem {
  id: string;
  title: string;
  status: QuizStatus;
  question_count: number;
  difficulty: Difficulty;
  visibility: Visibility;
  join_code: string;
  created_at: string;
  attempt_count: number;
}

export interface MaterialItem {
  ref: string;
  title: string;
  summary?: string;
  category?: string;
  read_min?: number;
  region?: string;
}

export interface Material {
  source_ref: string;
  title: string;
  text: string;
  truncated: boolean;
}

export interface Stats {
  attempt_count: number;
  avg_score_pct: number | null;
  distribution: { range: string; count: number }[];
  recent: { participant: string; score: number; total: number; submitted_at: string }[];
}

// Auth
export const login = (email: string, password: string) =>
  call<Tokens>((signal) => api.POST('/auth/login', { body: { email, password }, signal }));

export const register = (email: string, password: string, display_name: string) =>
  call<Tokens>((signal) =>
    api.POST('/auth/register', { body: { email, password, display_name }, signal }),
  );

export const logout = (refresh_token: string) =>
  call<void>((signal) => api.POST('/auth/logout', { body: { refresh_token }, signal }));

export const refreshTokens = (refresh_token: string) =>
  call<Omit<Tokens, 'user'>>((signal) =>
    api.POST('/auth/refresh', { body: { refresh_token }, signal }),
  );

export const getProfile = (token: string) =>
  call<Profile>((signal) => api.GET('/me', { headers: bearer(token), signal }));

export const deleteAccount = (token: string) =>
  call<void>((signal) => api.DELETE('/me', { headers: bearer(token), signal }));

// Quizzes (teacher)
export const createQuiz = (token: string, body: Record<string, unknown>) =>
  call<{ id: string; status: QuizStatus; join_code: string; version: number }>((signal) =>
    api.POST('/quizzes', { body, headers: bearer(token), signal }),
  );

export const getQuiz = (token: string | null, id: string) =>
  call<QuizView>((signal) =>
    api.GET('/quizzes/{id}', { params: { path: { id } }, headers: bearer(token), signal }),
  );

export const patchQuiz = (
  token: string,
  id: string,
  body: { title?: string; visibility?: Visibility; show_answers?: boolean; max_attempts?: number },
) =>
  call<QuizView>((signal) =>
    api.PATCH('/quizzes/{id}', { params: { path: { id } }, body, headers: bearer(token), signal }),
  );

export const deleteQuiz = (token: string, id: string) =>
  call<void>((signal) =>
    api.DELETE('/quizzes/{id}', { params: { path: { id } }, headers: bearer(token), signal }),
  );

export const myQuizzes = (token: string) =>
  call<{ items: MyQuizItem[]; total: number }>((signal) =>
    api.GET('/me/quizzes', {
      params: { query: { page_size: 50 } },
      headers: bearer(token),
      signal,
    }),
  );

export const quizStats = (token: string, id: string) =>
  call<Stats>((signal) =>
    api.GET('/quizzes/{id}/stats', { params: { path: { id } }, headers: bearer(token), signal }),
  );

// Participants
export const joinInfo = (code: string) =>
  call<JoinInfo>((signal) => api.GET('/join/{code}', { params: { path: { code } }, signal }));

export const startAnonAttempt = (join_code: string, participant_name: string) =>
  call<AttemptStart>((signal) =>
    api.POST('/attempts', { body: { join_code, participant_name }, signal }),
  );

export const submitAttempt = (
  attemptId: string,
  answers: { question_id: string; option_index: number }[],
) =>
  call<SubmitResult>((signal) =>
    api.POST('/attempts/{id}/submit', {
      params: { path: { id: attemptId } },
      body: { answers },
      signal,
    }),
  );

// Neighbour material sources (through the integration layer)
export const healthTopicList = () =>
  call<Envelope<{ items: MaterialItem[] }>>((signal) =>
    api.GET('/material-sources/health-topics', { signal }),
  );

export const healthTopicMaterial = (id: string) =>
  call<Envelope<{ material: Material }>>((signal) =>
    api.GET('/material-sources/health-topics/{id}', { params: { path: { id } }, signal }),
  );

export const destinationSearch = (q: string) =>
  call<Envelope<{ items: MaterialItem[] }>>((signal) =>
    api.GET('/material-sources/destination-stories', { params: { query: { q } }, signal }),
  );

export const destinationMaterial = (id: string) =>
  call<Envelope<{ material: Material }>>((signal) =>
    api.GET('/material-sources/destination-stories/{id}', { params: { path: { id } }, signal }),
  );

// PDF diurai di IL. Unggahan butuh waktu jauh lebih lama dari bawaan 10 detik.
export function createQuizFromPdf(
  token: string,
  fields: { title: string; question_count: number; difficulty: Difficulty; visibility: string },
  file: Blob,
  name: string,
) {
  const form = new FormData();
  form.append('file', file, name);
  for (const [k, v] of Object.entries(fields)) form.append(k, String(v));
  return call<{ id: string; truncated?: boolean }>(
    (signal) =>
      api.POST('/quizzes/from-pdf', {
        // FormData diteruskan apa adanya, jadi tipe objek dari kontrak tidak berlaku.
        body: form as never,
        bodySerializer: (b) => b,
        headers: bearer(token),
        signal,
      }),
    60_000,
  );
}
