import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

/** Folders that may use the platform (RLS-bypassing) database role. */
const PLATFORM_ALLOWED = [
  'backend/src/modules/auth/**',
  'backend/src/modules/tenants/**',
  'backend/src/modules/platform/**',
  'backend/src/core/tenancy/**',
  'backend/src/jobs/fanout/**',
  'backend/src/db/**',
  'backend/test/**',
];

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '**/coverage/**',
      'backend/src/db/schema.generated.ts',
      'backend/src/db/.drizzle-pull/**',
      'frontend/**',
      '.github/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node } },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-console': ['warn', { allow: ['error', 'warn'] }],
    },
  },
  // Module boundaries: other modules are reached ONLY through their index.ts
  {
    files: ['backend/src/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/modules/*/*', '**/modules/*/*'],
              message:
                'Import another module through its public index (e.g. "@/modules/auth"), not its internals.',
            },
          ],
        },
      ],
    },
  },
  // withPlatform() bypasses RLS: only the listed places may import the db client's platform functions.
  {
    files: ['backend/src/**/*.ts'],
    ignores: PLATFORM_ALLOWED,
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'ImportSpecifier[imported.name=/^(withPlatform|platformDb)$/]',
          message:
            'withPlatform/platformDb bypass tenant isolation. Use withTenant(), or move this code to an allowed module.',
        },
      ],
    },
  },
  {
    files: ['backend/src/db/cli/**/*.ts', 'backend/src/db/tools/**/*.ts', 'backend/test/**/*.ts'],
    rules: { 'no-console': 'off' },
  },
);
