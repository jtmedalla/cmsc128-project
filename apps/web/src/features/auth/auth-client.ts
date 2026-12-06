import { adminClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';
import { API_URL } from '@/lib/env';

export const authClient = createAuthClient({
  baseURL: API_URL,
  plugins: [adminClient()],
  // Better Auth keeps the `fetch` it saw at import; look it up per call so
  // tests can stub it like every other request.
  fetchOptions: { customFetchImpl: (...args) => fetch(...args) },
});
