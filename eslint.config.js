import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';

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

const SQL_RAW = {
  selector: "CallExpression[callee.object.name='sql'][callee.property.name='raw']",
  message:
    'sql.raw() splices text into the query and enables SQL injection. Use the sql`` template tag with ${value} (bound parameters).',
};
const SQL_UNSAFE = {
  selector: "CallExpression[callee.property.name='unsafe']",
  message: '.unsafe() builds SQL from strings. Use bound parameters.',
};
const WITH_PLATFORM = {
  selector: 'ImportSpecifier[imported.name=/^(withPlatform|platformDb)$/]',
  message:
    'withPlatform/platformDb bypass tenant isolation. Use withTenant(), or move this code to an allowed module.',
};

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '**/coverage/**',
      'backend/src/db/schema.generated.ts',
      'backend/src/db/.drizzle-pull/**',
      'frontend/public/**',
      'demo-video/**',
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
  // SQL injection guard: values must always be bound parameters. `sql.raw()` / `.unsafe()` are only for admin CLI + generator.
  {
    files: ['backend/src/**/*.ts'],
    ignores: ['backend/src/db/cli/**', 'backend/src/db/tools/**'],
    rules: { 'no-restricted-syntax': ['error', SQL_RAW, SQL_UNSAFE] },
  },
  // withPlatform() bypasses RLS: only the listed places may import the db client's platform functions.
  {
    files: ['backend/src/**/*.ts'],
    ignores: PLATFORM_ALLOWED,
    rules: { 'no-restricted-syntax': ['error', SQL_RAW, SQL_UNSAFE, WITH_PLATFORM] },
  },
  // The web app runs in a browser: browser globals and the two classic hook rules.
  {
    files: ['frontend/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    languageOptions: { globals: { ...globals.browser } },
    rules: { 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'warn' },
  },
  {
    files: ['backend/src/db/cli/**/*.ts', 'backend/src/db/tools/**/*.ts', 'backend/test/**/*.ts'],
    rules: { 'no-console': 'off' },
  },
);
