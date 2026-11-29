import { ApiError, type ApiErrorKind } from '@/api/client';
import { strings } from '@/strings';

// Maps any thrown value to a message the user can read.
export function messageFor(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === 'not_found') return strings.join.notFound;
    if (err.code === 'quiz_not_ready') return strings.join.notReady;
    if (err.code === 'rate_limited') return strings.create.rateLimited;
    if (err.code === 'attempt_limit') return strings.join.limitReached;
    if (err.code === 'attempt_expired') return strings.play.expired;
    return kindMessage(err.kind, err.message);
  }
  return strings.common.serverError;
}

export function kindMessage(kind: ApiErrorKind, fallback: string): string {
  switch (kind) {
    case 'network':
      return strings.common.offline;
    case 'timeout':
      return strings.common.timeout;
    case 'server':
      return strings.common.serverError;
    default:
      return fallback;
  }
}
