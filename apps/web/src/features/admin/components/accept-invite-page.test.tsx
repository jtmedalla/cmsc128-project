import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders, respondWith } from '@/testing/render';
import { AcceptInvitePage } from './accept-invite-page';

const preview = { email: 'nia@example.com', role: 'responder' };

/** Answers the preview, then `accept` for the submit. */
function stubApi(accept: { status: number; body?: unknown }) {
  const fetch = vi.fn(async (_url: string, init?: RequestInit) =>
    init?.method === 'POST'
      ? new Response(
          accept.body === undefined ? null : JSON.stringify(accept.body),
          { status: accept.status },
        )
      : new Response(JSON.stringify(preview), { status: 200 }),
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

function fill(password = 'password1234', confirm = password) {
  fireEvent.change(screen.getByLabelText('Name'), {
    target: { value: ' Nia Responder ' },
  });
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: password },
  });
  fireEvent.change(screen.getByLabelText('Confirm password'), {
    target: { value: confirm },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
}

describe('AcceptInvitePage', () => {
  it('creates the account, then offers sign-in', async () => {
    const fetch = stubApi({ status: 204 });
    renderWithProviders(<AcceptInvitePage token="tok" />);
    expect(await screen.findByText(/nia@example.com/)).toBeTruthy();
    fill();

    expect(await screen.findByText('Your account is ready')).toBeTruthy();
    const [url, init] = fetch.mock.calls.find(([, i]) => i?.method === 'POST')!;
    expect(url).toMatch(/\/invites\/tok\/accept$/);
    expect(JSON.parse(init!.body as string)).toEqual({
      name: 'Nia Responder',
      password: 'password1234',
    });
  });

  it('rejects a mismatched confirmation without sending', async () => {
    const fetch = stubApi({ status: 204 });
    renderWithProviders(<AcceptInvitePage token="tok" />);
    await screen.findByText(/nia@example.com/);
    fill('password1234', 'password9999');

    expect(await screen.findByText("Passwords don't match")).toBeTruthy();
    expect(fetch.mock.calls.some(([, i]) => i?.method === 'POST')).toBe(false);
  });

  it("shows the server's reason when the account can't be made", async () => {
    stubApi({
      status: 409,
      body: { statusCode: 409, message: 'This email already has an account' },
    });
    renderWithProviders(<AcceptInvitePage token="tok" />);
    await screen.findByText(/nia@example.com/);
    fill();
    await waitFor(() =>
      expect(
        screen.getByText('This email already has an account'),
      ).toBeTruthy(),
    );
  });

  it("says when the link doesn't work", async () => {
    respondWith(404, { statusCode: 404 });
    renderWithProviders(<AcceptInvitePage token="tok" />);
    expect(
      await screen.findByText("This invite link doesn't work"),
    ).toBeTruthy();
  });
});
