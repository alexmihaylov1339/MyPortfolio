'use client';

import { useEffect } from 'react';

import { useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/shared/components/AuthProvider';
import { useLogout } from '@shared/hooks';
import { UnauthorizedError } from '@shared/services';

import { useNotification } from './NotificationProvider';

const NOTICE_DURATION_MS = 8000;

/**
 * Logs the user out when any query or mutation gets a 401 while they are
 * logged in. Guests are ignored, so a wrong password on the login form is
 * not reported as an expired session.
 */
export function SessionExpiryHandler() {
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();
  const logout = useLogout();
  const { warning } = useNotification();

  useEffect(() => {
    if (!isAuthenticated) return;

    // Several requests usually fail together; only react to the first.
    let handled = false;
    const handleError = (error: unknown) => {
      if (handled || !(error instanceof UnauthorizedError)) return;
      handled = true;
      logout();
      warning('Your session expired, please log in again.', NOTICE_DURATION_MS);
    };

    const unsubscribeQueries = queryClient.getQueryCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'error') {
        handleError(event.action.error);
      }
    });
    const unsubscribeMutations = queryClient
      .getMutationCache()
      .subscribe((event) => {
        if (event.type === 'updated' && event.action.type === 'error') {
          handleError(event.action.error);
        }
      });

    return () => {
      unsubscribeQueries();
      unsubscribeMutations();
    };
  }, [isAuthenticated, logout, queryClient, warning]);

  return null;
}
