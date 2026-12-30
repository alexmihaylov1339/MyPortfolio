import { UnauthorizedError } from '@shared/services';

/** Retries up to `maxRetries` times, but never a 401 — the same token would just fail again. */
export function retryUnlessUnauthorized(maxRetries: number) {
  return (failureCount: number, error: Error) =>
    !(error instanceof UnauthorizedError) && failureCount < maxRetries;
}
