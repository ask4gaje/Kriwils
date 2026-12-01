import createClient from 'openapi-fetch';

import type { paths } from './schema';

// Single HTTP client for the integration layer. Every request goes through call().
export const API_BASE: string = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:6070';

export type ApiErrorKind = 'network' | 'timeout' | 'server' | 'client' | 'unauthorized';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly kind: ApiErrorKind;
  readonly fields: { field?: string; issue: string }[];

  constructor(
    status: number,
    code: string,
    message: string,
    kind: ApiErrorKind,
    fields: { field?: string; issue: string }[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.kind = kind;
    this.fields = fields;
  }
}

export function kindFromStatus(status: number): ApiErrorKind {
  if (status === 401) return 'unauthorized';
  if (status >= 500) return 'server';
  return 'client';
}

export const api = createClient<paths>({ baseUrl: `${API_BASE}/api/v1`, fetch: (r) => fetch(r) });

export const bearer = (token?: string | null): Record<string, string> =>
  token ? { Authorization: `Bearer ${token}` } : {};

type Result = { data?: unknown; error?: unknown; response: Response };

// call adalah satu-satunya tempat galat jaringan, batas waktu, dan status HTTP
// dinormalisasi menjadi ApiError. Sengaja tanpa middleware: di HP respons fetch bukan
// instanceof Response global, sehingga openapi-fetch menolaknya bila dikembalikan.
export async function call<T>(
  run: (signal: AbortSignal) => Promise<Result>,
  timeoutMs = 10_000,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let result: Result;
  try {
    result = await run(controller.signal);
  } catch (err) {
    const aborted = err instanceof Error && err.name === 'AbortError';
    throw new ApiError(
      0,
      aborted ? 'timeout' : 'network',
      aborted ? 'Permintaan terlalu lama' : 'Tidak ada koneksi',
      aborted ? 'timeout' : 'network',
    );
  } finally {
    clearTimeout(timer);
  }

  const { data, error, response } = result;
  if (!response.ok) {
    const err = (
      error as
        | {
            error?: {
              code?: string;
              message?: string;
              details?: { field?: string; issue: string }[];
            };
          }
        | undefined
    )?.error;
    throw new ApiError(
      response.status,
      err?.code ?? 'internal',
      err?.message ?? 'Terjadi kesalahan',
      kindFromStatus(response.status),
      err?.details ?? [],
    );
  }
  return data as T;
}

// Orchestrated responses wrap data in { data, meta }.
export interface Meta {
  partial: boolean;
  unavailable: string[];
  stale: boolean;
  request_id?: string;
}

export interface Envelope<T> {
  data: T;
  meta: Meta;
}
