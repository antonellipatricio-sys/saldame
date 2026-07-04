import { defineConfig } from 'vitest/config';

// Separate config for firestore.rules.test.ts, which needs the Firestore
// emulator running (`npm run test:rules`), unlike the default `npm test`.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['firestore.rules.test.ts'],
  },
});
