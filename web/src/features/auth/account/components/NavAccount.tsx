'use client';

import { useLogout } from '@shared/hooks';

import { useGetCurrentUser } from '../hooks';

/** Shows who is logged in, with a logout button, in the top navigation. */
export default function NavAccount() {
  const { data: user } = useGetCurrentUser();
  const logout = useLogout();

  return (
    <div className="flex min-w-0 items-center gap-3">
      {user && (
        <span
          title={user.email}
          className="max-w-56 truncate text-sm text-ink-muted"
        >
          {user.email}
        </span>
      )}
      <button
        type="button"
        onClick={logout}
        className="shrink-0 cursor-pointer whitespace-nowrap rounded-[var(--radius-control)] border border-line-soft px-2.5 py-1 text-sm font-medium text-ink-strong transition hover:border-line"
      >
        Log out
      </button>
    </div>
  );
}
