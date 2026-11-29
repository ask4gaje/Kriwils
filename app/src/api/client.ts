// Single HTTP client for the integration layer. Every request goes through request().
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

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string | null;
  query?: Record<string, string | number | undefined>;
  timeoutMs?: number;
}

export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const url = new URL(`${API_BASE}${path}`);
  for (const [k, v] of Object.entries(opts.query ?? {})) {
    if (v !== undefined) url.searchParams.set(k, String(v));
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 10_000);
  const headers: Record<string, string> = { Accept: 'application/json' };
  // FormData menentukan sendiri Content-Type beserta boundary-nya.
  const form = typeof FormData !== 'undefined' && opts.body instanceof FormData;
  if (opts.body !== undefined && !form) headers['Content-Type'] = 'application/json';
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;

  let res: Response;
  try {
    res = await fetch(url.toString(), {
      method: opts.method ?? 'GET',
      headers,
      body: form
        ? (opts.body as FormData)
        : opts.body !== undefined
          ? JSON.stringify(opts.body)
          : undefined,
      signal: controller.signal,
    });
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

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const json = text ? safeParse(text) : undefined;
  if (!res.ok) {
    const err = (
      json as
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
      res.status,
      err?.code ?? 'internal',
      err?.message ?? 'Terjadi kesalahan',
      kindFromStatus(res.status),
      err?.details ?? [],
    );
  }
  return json as T;
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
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
