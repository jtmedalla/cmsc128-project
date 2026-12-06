import { QueryClientProvider } from '@tanstack/react-query';
import { createRouter, RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ThemeProvider } from './components/theme-provider';
import { queryClient } from './lib/query-client';
import { routeTree } from './routeTree.gen';
import './index.css';

// Route head tags take over from the static defaults in index.html; leaving
// both would let the defaults shadow the per-page tags.
document.head
  .querySelectorAll('[data-seo-default]')
  .forEach((element) => element.remove());

const router = createRouter({ routeTree, context: { queryClient } });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
);
