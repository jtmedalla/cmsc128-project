import type { Account } from '@repo/shared';
import { QueryClient } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { authQueries } from '@/features/auth';
import { renderWithProviders, respondWith } from '@/testing/render';
import { UsersPage } from './users-page';

type Encoded = Omit<Account, 'createdAt'> & { createdAt: string };

const me: Encoded = {
  id: 'admin-1',
  name: 'Ada Admin',
  email: 'ada@example.com',
  role: 'admin',
  active: true,
  createdAt: '2026-11-01T08:00:00.000Z',
};
const ana: Encoded = {
  id: 'u1',
  name: 'Ana Responder',
  email: 'ana@example.com',
  role: 'responder',
  active: true,
  createdAt: '2026-11-02T08:00:00.000Z',
};

const invite = {
  id: '6f1c2b0e-8a4d-4c1e-9b7a-2d3e4f5a6b7c',
  email: 'new@example.com',
  role: 'responder',
  createdAt: '2026-12-01T08:00:00.000Z',
  expiresAt: '2099-12-08T08:00:00.000Z',
};

/**
 * Answers the users and invites lists, then `write` for anything else, and
 * returns the stub to inspect writes.
 */
function stubApi(
  { users = [me, ana], invites = [] as unknown[] } = {},
  write: { status: number; body?: unknown } = { status: 204 },
) {
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    const json = (status: number, body?: unknown) =>
      new Response(body === undefined ? null : JSON.stringify(body), {
        status,
      });
    if (!init?.method || init.method === 'GET') {
      if (url.endsWith('/admin/users')) return json(200, users);
      if (url.endsWith('/admin/invites')) return json(200, invites);
    }
    return json(write.status, write.body);
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

/** Renders the page signed in as `me`. */
function render() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  queryClient.setQueryData(authQueries.session().queryKey, {
    user: { id: me.id },
  } as never);
  return renderWithProviders(<UsersPage />, { queryClient });
}

describe('UsersPage', () => {
  it('lists accounts with their roles and locks your own', async () => {
    stubApi();
    render();
    expect(await screen.findByText('ana@example.com')).toBeTruthy();
    expect(screen.getByLabelText("Ana Responder's role").textContent).toContain(
      'Responder',
    );
    expect(screen.getByText('You')).toBeTruthy();
    expect(
      screen
        .getByLabelText('Ada Admin is active')
        .hasAttribute('data-disabled'),
    ).toBe(true);
    expect(
      screen
        .getByLabelText('Ana Responder is active')
        .hasAttribute('data-disabled'),
    ).toBe(false);
  });

  it('deactivates a user after confirming', async () => {
    stubApi();
    render();
    fireEvent.click(await screen.findByLabelText('Ana Responder is active'));

    const fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ...ana, active: false }), {
        status: 200,
      }),
    );
    vi.stubGlobal('fetch', fetch);
    fireEvent.click(await screen.findByRole('button', { name: 'Deactivate' }));

    await waitFor(() => expect(screen.getByText('Deactivated')).toBeTruthy());
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toMatch(/\/admin\/users\/u1$/);
    expect(JSON.parse(init.body)).toEqual({ active: false });
  });

  it('invites someone and shows the link once', async () => {
    const url = 'http://localhost:5173/invite/tok';
    const fetch = stubApi(
      {},
      {
        status: 201,
        body: {
          invite: { ...invite, email: 'nia@example.com' },
          url,
          email: 'sent',
        },
      },
    );
    render();
    fireEvent.click(await screen.findByRole('button', { name: 'Invite' }));
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'nia@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create invite' }));

    expect(
      ((await screen.findByLabelText('Invite link')) as HTMLInputElement).value,
    ).toBe(url);
    expect(
      screen.getByText(/We emailed this link to nia@example.com/),
    ).toBeTruthy();
    const [, init] = fetch.mock.calls.find(([, i]) => i?.method === 'POST')!;
    expect(JSON.parse(init!.body as string)).toEqual({
      email: 'nia@example.com',
      role: 'responder',
    });
  });

  it("says when the link wasn't emailed", async () => {
    stubApi(
      {},
      {
        status: 201,
        body: {
          invite,
          url: 'http://localhost:5173/invite/tok',
          email: 'failed',
        },
      },
    );
    render();
    fireEvent.click(await screen.findByRole('button', { name: 'Invite' }));
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: invite.email },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create invite' }));
    expect(
      await screen.findByText("The invite wasn't emailed: sending failed."),
    ).toBeTruthy();
    expect(screen.getByLabelText('Invite link')).toBeTruthy();
  });

  it("says why an email can't be invited", async () => {
    stubApi(
      {},
      {
        status: 409,
        body: { statusCode: 409, message: 'This email already has an account' },
      },
    );
    render();
    fireEvent.click(await screen.findByRole('button', { name: 'Invite' }));
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'ana@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create invite' }));
    expect(
      await screen.findByText('This email already has an account'),
    ).toBeTruthy();
  });

  it('lists pending invites and revokes one after confirming', async () => {
    const expired = {
      ...invite,
      id: '7f1c2b0e-8a4d-4c1e-9b7a-2d3e4f5a6b7c',
      email: 'old@example.com',
      expiresAt: '2026-01-01T08:00:00.000Z',
    };
    const fetch = stubApi({ invites: [invite, expired] });
    render();
    expect(await screen.findByText('new@example.com')).toBeTruthy();
    expect(screen.getByText('Expired')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Revoke the invite for new@example.com',
      }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Revoke' }));
    await waitFor(() =>
      expect(
        fetch.mock.calls.some(
          ([url, init]) =>
            init?.method === 'POST' &&
            url.endsWith(`/admin/invites/${invite.id}/revoke`),
        ),
      ).toBe(true),
    );
  });

  it('offers a retry when users fail to load', async () => {
    respondWith(500);
    render();
    expect(await screen.findByText("Couldn't load users")).toBeTruthy();
  });
});
