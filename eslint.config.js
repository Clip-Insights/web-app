import js from '@eslint/js';
import globals from 'globals';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tsParser from '@typescript-eslint/parser';
import tsPlugin from '@typescript-eslint/eslint-plugin';

const API_SERVICE_GROUPS = ['**/apiService', '**/apiService.js', '@/services/apiService', '@/services/apiService.js'];

const HTTP_BOUNDARY_RESTRICTED_SYNTAX = [
  {
    selector: 'ImportExpression[source.value=/^(axios(\\x2f.*)?|.*\\x2fapiService(\\.js)?)$/]',
    message:
      'Call HTTP through a feature service in src/services/* instead of dynamically importing axios or apiService.',
  },
  {
    selector: 'ImportExpression[source.type!="Literal"]',
    message: 'Dynamic imports must name the module as a plain string.',
  },
  {
    selector:
      'MemberExpression[object.type="MemberExpression"][object.object.type="MetaProperty"][object.property.name="env"][property.name="VITE_API_URL"]',
    message: 'Build API URLs inside src/services/* instead of reading import.meta.env.VITE_API_URL.',
  },
];

export default [
  { ignores: ['dist', 'dist-e2e', 'test-results', 'playwright-report'] },
  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    settings: { react: { version: '19.0' } },
    plugins: {
      react,
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...js.configs.recommended.rules,
      ...react.configs.recommended.rules,
      ...react.configs['jsx-runtime'].rules,
      ...reactHooks.configs.recommended.rules,
      'react/jsx-no-target-blank': 'off',
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { parser: tsParser },
    plugins: { '@typescript-eslint': tsPlugin },
    rules: {
      'no-undef': 'off',
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': 'error',
      'no-redeclare': 'off',
      '@typescript-eslint/no-redeclare': 'error',
    },
  },
  {
    files: ['src/components/ui/**/*.{js,jsx}'],
    rules: {
      'react/prop-types': 'off',
      'react-refresh/only-export-components': 'off',
      'no-unused-vars': ['error', { varsIgnorePattern: '^React$' }],
    },
  },
  {
    files: ['src/**/*.{js,jsx,ts,tsx}'],
    ignores: ['src/services/**', 'src/**/*.test.*', 'src/test/**', 'src/context/AuthContext.jsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'axios', message: 'Call HTTP through a function in src/services/*.' }],
          patterns: [
            {
              group: ['axios/*'],
              message: 'Call HTTP through a function in src/services/*.',
            },
            {
              group: API_SERVICE_GROUPS,
              importNames: ['getApiUrl', 'apiRequest', 'getData', 'accountRequest'],
              message: 'Use a feature service in src/services/* instead of low-level apiService helpers.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'Call HTTP through a function in src/services/*.' },
        { name: 'XMLHttpRequest', message: 'Call HTTP through a function in src/services/*.' },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'window', property: 'fetch', message: 'Call HTTP through a function in src/services/*.' },
        { object: 'globalThis', property: 'fetch', message: 'Call HTTP through a function in src/services/*.' },
        { object: 'self', property: 'fetch', message: 'Call HTTP through a function in src/services/*.' },
        { object: 'window', property: 'XMLHttpRequest', message: 'Call HTTP through a function in src/services/*.' },
        {
          object: 'globalThis',
          property: 'XMLHttpRequest',
          message: 'Call HTTP through a function in src/services/*.',
        },
        { object: 'self', property: 'XMLHttpRequest', message: 'Call HTTP through a function in src/services/*.' },
      ],
      'no-restricted-syntax': ['error', ...HTTP_BOUNDARY_RESTRICTED_SYNTAX],
    },
  },
  {
    files: ['src/context/AuthContext.jsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'axios', message: 'Call HTTP through a function in src/services/*.' }],
          patterns: [
            { group: ['axios/*'], message: 'Call HTTP through a function in src/services/*.' },
            {
              group: API_SERVICE_GROUPS,
              importNames: ['getApiUrl', 'getData', 'accountRequest'],
              message: 'Build API URLs inside src/services/*, not in AuthContext.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'Call HTTP through a function in src/services/*.' },
        { name: 'XMLHttpRequest', message: 'Call HTTP through a function in src/services/*.' },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'window', property: 'fetch', message: 'Call HTTP through a function in src/services/*.' },
        { object: 'globalThis', property: 'fetch', message: 'Call HTTP through a function in src/services/*.' },
        { object: 'self', property: 'fetch', message: 'Call HTTP through a function in src/services/*.' },
      ],
      'no-restricted-syntax': ['error', ...HTTP_BOUNDARY_RESTRICTED_SYNTAX],
    },
  },
  {
    files: ['playwright.config.js', 'e2e/**/*.{js,mjs}'],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.browser,
      },
    },
    rules: {
      'react-hooks/rules-of-hooks': 'off',
      'react-refresh/only-export-components': 'off',
    },
  },
];
