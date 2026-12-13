import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import prettier from 'eslint-config-prettier/flat';

const LOCAL_DATE_METHODS =
  'getFullYear|getMonth|getDate|getDay|getHours|getMinutes|getSeconds|setFullYear|setMonth|setDate|setHours|setMinutes|setSeconds|toLocaleDateString|toLocaleTimeString|toLocaleString|getTimezoneOffset';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  {
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          // ADR-009: business dates/times go through src/lib/time.ts.
          selector: `CallExpression[callee.property.name=/^(${LOCAL_DATE_METHODS})$/]`,
          message:
            'Machine-local Date methods depend on the server/browser time zone. Use helpers from @/lib/time (BUSINESS_TZ) instead.',
        },
        {
          selector: 'Literal[value=/[+]07:?00/]',
          message: 'Do not hard-code the +07:00 offset. Use @/lib/time (BUSINESS_TZ).',
        },
        {
          // 12-Dec-2026: confirmations are our own dialog, never the browser's.
          selector:
            "CallExpression[callee.object.name='window'][callee.property.name=/^(confirm|alert|prompt)$/], CallExpression[callee.name=/^(confirm|alert|prompt)$/]",
          message: 'Use <ConfirmForm> (src/components/ui/confirm.tsx), not the browser dialogs.',
        },
        {
          // ADR-002: the secret key is read only by src/lib/supabase/admin.ts.
          selector:
            "MemberExpression[object.property.name='env'][property.name=/SECRET|SERVICE_ROLE/]",
          message: 'Secret keys may only be read in src/lib/supabase/admin.ts.',
        },
      ],
    },
  },
  {
    files: ['src/lib/time.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    files: ['src/lib/supabase/admin.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    files: ['scripts/**', 'tests/**', '*.config.*'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  globalIgnores([
    '.next/**',
    '.open-next/**',
    '.wrangler/**',
    'out/**',
    'build/**',
    'coverage/**',
    'playwright-report/**',
    'test-results/**',
    'next-env.d.ts',
    'src/types/database.ts',
    'supabase/**',
  ]),
]);
