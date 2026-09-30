import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          environment: 'node',
          include: ['ai-drafts/tests/**/*.test.ts', 'competency-suggest/tests/**/*.test.ts', 'importers/tests/**/*.test.ts'],
        },
      },
      {
        // Needs the local Supabase stack (apps/web/.env.test).
        test: {
          name: 'integration',
          environment: 'node',
          include: ['sheet-sync/tests/**/*.test.ts', 'nightly/tests/**/*.test.ts'],
          setupFiles: ['../apps/web/tests/support/env.ts'],
          fileParallelism: false,
        },
      },
    ],
  },
});
