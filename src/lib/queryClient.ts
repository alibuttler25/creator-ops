import { QueryClient } from "@tanstack/react-query";

/**
 * Default TanStack Query options for the dashboard. 30s stale time keeps the
 * sidebar / counts fresh without re-fetching on every navigation.
 */
export const DEFAULT_STALE_TIME = 30 * 1000;

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: DEFAULT_STALE_TIME,
        refetchOnWindowFocus: false,
        retry: 1,
      },
      mutations: {
        retry: 0,
      },
    },
  });
}
