/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import { configDefaults } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'node',
    // Firestore rules tests need the emulator running (`npm run test:rules`);
    // keep them out of the default fast/hermetic `npm test` run.
    exclude: [...configDefaults.exclude, 'firestore.rules.test.ts'],
  },
})
