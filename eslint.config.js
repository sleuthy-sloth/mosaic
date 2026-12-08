// Lint config for Mosaic.
// Dependency boundaries follow docs/05-architecture.md §9 and are enforced below.
import tseslint from 'typescript-eslint';

// Builds a no-restricted-imports rule value forbidding a set of import groups.
const forbid = (groups, message) => [
  'error',
  {
    patterns: groups.map((group) => ({
      group: Array.isArray(group) ? group : [group],
      message,
    })),
  },
];

const NOT_SCHEMA = forbid(
  [
    '@mosaic/ui', '@mosaic/sdk', '@mosaic/sdk-testing', '@mosaic/modules',
    '@mosaic/test-utils', '@mosaic/tokens', '@mosaic/tools',
    '@mosaic/templates', '@mosaic/plugins', 'mosaic-web', 'mosaic-server',
    'react', 'react-dom',
  ],
  'engine depends on @mosaic/schema only (docs/05 §9) — never on React, the DOM beyond types, or ui.',
);

const NOT_SDK_UI = forbid(
  [
    '@mosaic/engine', '@mosaic/schema', '@mosaic/sdk-testing',
    '@mosaic/test-utils', '@mosaic/tokens', '@mosaic/tools',
    '@mosaic/templates', '@mosaic/plugins', 'mosaic-web', 'mosaic-server',
    'react', 'react-dom',
  ],
  'modules depend on @mosaic/sdk and @mosaic/ui only (docs/05 §9) — never on apps/*, engine, or each other.',
);

const NO_SERVER = forbid(
  ['mosaic-server', 'apps/server', '**/apps/server/**'],
  'apps/web may depend on everything in packages, but not on apps/server (docs/05 §9).',
);

const NO_UI = forbid(
  [
    '@mosaic/ui', '@mosaic/tokens', '@mosaic/engine', '@mosaic/sdk',
    '@mosaic/sdk-testing', '@mosaic/modules', '@mosaic/test-utils',
    'mosaic-web', 'react', 'react-dom',
  ],
  'apps/server depends on @mosaic/schema and no UI packages (docs/05 §9).',
);

const NO_HOST = forbid(
  [
    '@mosaic/engine', '@mosaic/schema', '@mosaic/sdk-testing',
    '@mosaic/ui', '@mosaic/tokens', '@mosaic/modules', '@mosaic/test-utils',
    '@mosaic/tools', '@mosaic/templates', '@mosaic/plugins',
    'mosaic-web', 'mosaic-server',
  ],
  'sdk exports types and the RPC client only; it has no dependency on host internals (docs/05 §9).',
);

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      'docs/**',
      'templates/**',
      'plugins/**',
    ],
  },
  ...tseslint.configs.recommended,
  {
    files: ['packages/engine/src/**/*.ts'],
    rules: { 'no-restricted-imports': NOT_SCHEMA },
  },
  {
    files: ['packages/modules/src/**/*.ts'],
    rules: { 'no-restricted-imports': NOT_SDK_UI },
  },
  {
    files: ['apps/web/src/**/*.ts'],
    rules: { 'no-restricted-imports': NO_SERVER },
  },
  {
    files: ['apps/server/src/**/*.ts'],
    rules: { 'no-restricted-imports': NO_UI },
  },
  {
    files: ['packages/sdk/src/**/*.ts'],
    rules: { 'no-restricted-imports': NO_HOST },
  },
);
