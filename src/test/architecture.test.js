import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const cwd = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const eslint = new ESLint({ cwd });

async function messagesFor(code, filePath) {
  const [result] = await eslint.lintText(code, { filePath: path.join(cwd, filePath) });
  return result.messages.map(({ ruleId, message }) => `${ruleId}: ${message}`);
}

describe('HTTP boundary lint rules', () => {
  it.each([
    [
      'a page calling fetch',
      'src/pages/Example/Example.jsx',
      "export default function Example() { fetch('/x'); return null; }",
      'no-restricted-globals',
    ],
    [
      'a page calling window.fetch',
      'src/pages/Example/Example.jsx',
      "export default function Example() { window.fetch('/x'); return null; }",
      'no-restricted-properties',
    ],
    [
      'globalThis.fetch',
      'src/utils/example.js',
      "export const load = () => globalThis.fetch('/x');",
      'no-restricted-properties',
    ],
    ['self.fetch', 'src/utils/example.js', "export const load = () => self.fetch('/x');", 'no-restricted-properties'],
    [
      'XMLHttpRequest',
      'src/utils/example.js',
      'export const load = () => new XMLHttpRequest();',
      'no-restricted-globals',
    ],
    [
      'a component importing axios',
      'src/components/Example/Example.jsx',
      "import axios from 'axios';\nexport default function Example() { axios('/x'); return null; }",
      'no-restricted-imports',
    ],
    [
      'a component importing axios subpath',
      'src/components/Example/Example.jsx',
      "import axios from 'axios/dist/axios';\nexport default function Example() { axios('/x'); return null; }",
      'no-restricted-imports',
    ],
    [
      'a hook importing the aliased getApiUrl',
      'src/hooks/useExample.js',
      "import { getApiUrl } from '@/services/apiService';\nexport const useExample = () => getApiUrl('x');",
      'no-restricted-imports',
    ],
    [
      'a hook importing the relative getApiUrl',
      'src/hooks/useExample.js',
      "import { getApiUrl } from '../services/apiService';\nexport const useExample = () => getApiUrl('x');",
      'no-restricted-imports',
    ],
    [
      'a hook importing apiRequest/getData/accountRequest',
      'src/hooks/useExample.js',
      "import { apiRequest, getData, accountRequest } from '@/services/apiService';\nexport const useExample = () => [apiRequest, getData, accountRequest];",
      'no-restricted-imports',
    ],
    [
      'a hook dynamically importing axios',
      'src/hooks/useExample.js',
      "export const load = () => import('axios');",
      'no-restricted-syntax',
    ],
    [
      'a hook dynamically importing apiService',
      'src/hooks/useExample.js',
      "export const load = () => import('../services/apiService');",
      'no-restricted-syntax',
    ],
    [
      'a hook importing axios through a template literal',
      'src/hooks/useExample.js',
      'export const load = () => import(`axios`);',
      'no-restricted-syntax',
    ],
    [
      'a hook importing a module by variable',
      'src/hooks/useExample.js',
      'export const load = name => import(name);',
      'no-restricted-syntax',
    ],
    [
      'a hook constructing URLs from VITE_API_URL',
      'src/hooks/useExample.js',
      'export const url = () => `${import.meta.env.VITE_API_URL}/api/x`;',
      'no-restricted-syntax',
    ],
  ])('rejects %s', async (_name, filePath, code, rule) => {
    expect((await messagesFor(code, filePath)).some((message) => message.startsWith(rule))).toBe(true);
  });

  it('accepts a component that consumes a service', async () => {
    const code =
      "import { fetchFiles } from '@/services/fileService';\nexport default function Example() { return fetchFiles ? null : null; }";
    expect(await messagesFor(code, 'src/components/Example/Example.jsx')).toEqual([]);
  });

  it('allows services to use fetch and axios', async () => {
    const code = "import axios from 'axios';\nexport const load = () => fetch('/x').then(() => axios('/y'));";
    expect(await messagesFor(code, 'src/services/exampleService.js')).toEqual([]);
  });

  it('allows AuthContext to import apiRequest while still forbidding getApiUrl and fetch', async () => {
    const okCode = "import { apiRequest } from '../services/apiService';\nexport const run = () => apiRequest({});";
    expect(await messagesFor(okCode, 'src/context/AuthContext.jsx')).toEqual([]);

    const badCode =
      "import { getApiUrl } from '../services/apiService';\nexport const run = () => fetch(getApiUrl('x'));";
    const msgs = await messagesFor(badCode, 'src/context/AuthContext.jsx');
    expect(msgs.some((m) => m.startsWith('no-restricted-imports'))).toBe(true);
    expect(msgs.some((m) => m.startsWith('no-restricted-globals'))).toBe(true);
  });

  it('lints ordinary TypeScript syntax cleanly', async () => {
    const tsCode = [
      'export type Callback = (value: string) => void;',
      'export function format(x: string): string;',
      'export function format(x: number): string;',
      'export function format(x: string | number): string { return String(x); }',
      'export const init: RequestInit = { method: "GET" };',
    ].join('\n');
    expect(await messagesFor(tsCode, 'src/utils/typedHelper.ts')).toEqual([]);
  });
});
