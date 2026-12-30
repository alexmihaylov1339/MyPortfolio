import { QueryClient, QueryClientProvider, useMutation, useQuery } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';

import { AuthProvider, useAuth } from '@/shared/components/AuthProvider';
import { AUTH_TOKEN_KEY } from '@/shared/constants';
import { UnauthorizedError } from '@shared/services';

import { NotificationProvider } from './NotificationProvider';
import { retryUnlessUnauthorized } from './retryPolicy';
import { SessionExpiryHandler } from './SessionExpiryHandler';

const mockReplace = jest.fn();
const mockRouter = { replace: mockReplace };

jest.mock('next/navigation', () => ({
  useRouter: () => mockRouter,
}));

const NOTICE = 'Your session expired, please log in again.';

function FailingQueries({ error }: { error: Error }) {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? (
    <>
      <FailingQuery name="a" error={error} />
      <FailingQuery name="b" error={error} />
    </>
  ) : null;
}

function FailingQuery({ name, error }: { name: string; error: Error }) {
  const { isError } = useQuery({
    queryKey: [name],
    queryFn: () => Promise.reject(error),
  });
  return isError ? <p>{name} failed</p> : null;
}

function FailingMutation() {
  const { isAuthenticated } = useAuth();
  const { mutate, isError } = useMutation({
    mutationFn: () => Promise.reject(new UnauthorizedError()),
  });
  return (
    <>
      <p>{isAuthenticated ? 'logged in' : 'guest'}</p>
      <button onClick={() => mutate()}>submit</button>
      {isError && <p>mutation failed</p>}
    </>
  );
}

function renderApp(children: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: retryUnlessUnauthorized(1), retryDelay: 0 },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <NotificationProvider>
          <SessionExpiryHandler />
          {children}
        </NotificationProvider>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe('SessionExpiryHandler', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.localStorage.clear();
  });

  it('logs out once when several queries get a 401', async () => {
    window.localStorage.setItem(AUTH_TOKEN_KEY, 'expired');
    renderApp(<FailingQueries error={new UnauthorizedError()} />);

    expect(await screen.findAllByText(NOTICE)).toHaveLength(1);
    expect(window.localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull();
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith('/login');
  });

  it('logs out when a mutation gets a 401', async () => {
    window.localStorage.setItem(AUTH_TOKEN_KEY, 'expired');
    renderApp(<FailingMutation />);
    await screen.findByText('logged in');

    act(() => screen.getByText('submit').click());

    expect(await screen.findByText(NOTICE)).toBeInTheDocument();
    expect(mockReplace).toHaveBeenCalledWith('/login');
  });

  it('keeps the session on other errors', async () => {
    window.localStorage.setItem(AUTH_TOKEN_KEY, 'valid');
    renderApp(<FailingQueries error={new Error('Server down')} />);

    expect(await screen.findByText('a failed')).toBeInTheDocument();
    expect(window.localStorage.getItem(AUTH_TOKEN_KEY)).toBe('valid');
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('ignores a 401 for guests, such as a wrong password', async () => {
    renderApp(<FailingMutation />);
    await waitFor(() => expect(screen.getByText('guest')).toBeInTheDocument());

    act(() => screen.getByText('submit').click());

    expect(await screen.findByText('mutation failed')).toBeInTheDocument();
    expect(screen.queryByText(NOTICE)).not.toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});

describe('retryUnlessUnauthorized', () => {
  it('never retries a 401 and caps other errors', () => {
    const retry = retryUnlessUnauthorized(3);
    expect(retry(0, new UnauthorizedError())).toBe(false);
    expect(retry(2, new Error('x'))).toBe(true);
    expect(retry(3, new Error('x'))).toBe(false);
  });
});
