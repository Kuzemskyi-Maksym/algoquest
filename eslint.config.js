import js from '@eslint/js';
import globals from 'globals';
import ts from 'typescript-eslint';

export default ts.config(
  { ignores: ['src/sw.js', 'dist', 'node_modules', '.shots', '.vercel'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  { files: ['src/**', 'tests/**'], languageOptions: { globals: globals.browser } },
  { files: ['scripts/**', '*.config.*'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
);
