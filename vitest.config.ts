import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// OD-17: unit tests cover pure logic only (src/lib/*, src/features/*/logic.ts).
export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts', 'src/**/*.test.ts'],
  },
});
