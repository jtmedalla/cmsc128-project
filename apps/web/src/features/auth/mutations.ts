import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { authClient } from './auth-client';
import { authQueries } from './queries';

/** Unwraps Better Auth's `{ data, error }` result, throwing its error. */
async function unwrap<T>(
  result: Promise<{ data: T; error: null } | { data: null; error: unknown }>,
) {
  const { data, error } = await result;
  if (error) throw error;
  return data as T;
}

/**
 * Renames the signed-in user. The shell reads the name from the route
 * context, so the router reloads it once the session refetches.
 */
export function useUpdateNameMutation() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: (name: string) => unwrap(authClient.updateUser({ name })),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: authQueries.session().queryKey,
      });
      await router.invalidate();
    },
  });
}

export function useChangePasswordMutation() {
  return useMutation({
    mutationFn: (input: {
      currentPassword: string;
      newPassword: string;
      revokeOtherSessions: boolean;
    }) => unwrap(authClient.changePassword(input)),
  });
}
