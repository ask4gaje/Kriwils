const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expo,
  {
    settings: { 'import/resolver': { typescript: { project: './tsconfig.json' } } },
    rules: { 'no-console': ['warn', { allow: ['warn', 'error'] }] },
  },
  { ignores: ['dist/*', 'src/api/schema.d.ts', 'coverage/*'] },
]);
