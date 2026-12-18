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
    ['a page calling fetch', 'src/pages/Example/Example.jsx', "export default function Example() { fetch('/x'); return null; }", 'no-restricted-globals'],
    ['a page calling window.fetch', 'src/pages/Example/Example.jsx', "export default function Example() { window.fetch('/x'); return null; }", 'no-restricted-properties'],
    ['globalThis.fetch', 'src/utils/example.js', "export const load = () => globalThis.fetch('/x');", 'no-restricted-properties'],
    ['a component importing axios', 'src/components/Example/Example.jsx', "import axios from 'axios';\nexport default function Example() { axios('/x'); return null; }", 'no-restricted-imports'],
    ['a hook importing the aliased getApiUrl', 'src/hooks/useExample.js', "import { getApiUrl } from '@/services/apiService';\nexport const useExample = () => getApiUrl('x');", 'no-restricted-imports'],
    ['a hook importing the relative getApiUrl', 'src/hooks/useExample.js', "import { getApiUrl } from '../services/apiService';\nexport const useExample = () => getApiUrl('x');", 'no-restricted-imports'],
  ])('rejects %s', async (_name, filePath, code, rule) => {
    expect((await messagesFor(code, filePath)).some(message => message.startsWith(rule))).toBe(true);
  });

  it('accepts a component that consumes a service', async () => {
    const code = "import { fetchFiles } from '@/services/fileService';\nexport default function Example() { return fetchFiles ? null : null; }";
    expect(await messagesFor(code, 'src/components/Example/Example.jsx')).toEqual([]);
  });

  it('allows services to use fetch and axios', async () => {
    const code = "import axios from 'axios';\nexport const load = () => fetch('/x').then(() => axios('/y'));";
    expect(await messagesFor(code, 'src/services/exampleService.js')).toEqual([]);
  });
});
