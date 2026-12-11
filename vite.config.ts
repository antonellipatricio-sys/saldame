import { configDefaults, defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  test: {
    environment: 'node',
    // Firestore rules tests need the emulator running (`npm run test:rules`);
    // keep them out of the default fast/hermetic `npm test` run.
    exclude: [...configDefaults.exclude, 'firestore.rules.test.ts'],
  },
})
