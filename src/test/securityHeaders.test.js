import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();

describe('vercel.json security headers', () => {
  const config = JSON.parse(readFileSync(resolve(ROOT, 'vercel.json'), 'utf8'));
  const globalRule = config.headers.find((entry) => entry.source === '/(.*)');
  const headersByKey = Object.fromEntries(
    (globalRule?.headers ?? []).map((h) => [h.key.toLowerCase(), h.value])
  );

  it('sets clickjacking, MIME sniffing, referrer, permissions, and host-only HSTS headers on all routes', () => {
    expect(globalRule).toBeTruthy();
    expect(headersByKey['x-frame-options']).toBe('DENY');
    expect(headersByKey['x-content-type-options']).toBe('nosniff');
    expect(headersByKey['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headersByKey['permissions-policy']).toContain('camera=()');
    expect(headersByKey['strict-transport-security']).toBe('max-age=63072000');
    expect(headersByKey['strict-transport-security']).not.toContain('preload');
  });

  it('sets a CSP that blocks framing, avoids unsafe-inline scripts, and allows required providers', () => {
    const csp = headersByKey['content-security-policy'];
    expect(csp).toBeTruthy();

    const directives = Object.fromEntries(
      csp.split(';').map((part) => {
        const [name, ...values] = part.trim().split(/\s+/);
        return [name, values];
      })
    );

    expect(directives['default-src']).toEqual(["'self'"]);
    expect(directives['frame-ancestors']).toEqual(["'none'"]);
    expect(directives['object-src']).toEqual(["'none'"]);
    expect(directives['script-src']).not.toContain("'unsafe-inline'");
    expect(directives['script-src']).not.toContain("'unsafe-eval'");
    expect(directives['script-src']).toContain("'wasm-unsafe-eval'");
    expect(directives['script-src']).toContain('https://accounts.google.com');
    expect(directives['script-src']).toContain('https://cdn.paddle.com');
    expect(directives['script-src']).toContain('https://sandbox-cdn.paddle.com');
    expect(directives['connect-src']).toContain('https://clipinsights-159611886407.europe-west1.run.app');
    expect(directives['connect-src']).toContain('https://api.clipinsights.org');
    expect(directives['connect-src']).toContain('https://*.paddle.com');
    expect(directives['frame-src']).toContain('https://accounts.google.com');
    expect(directives['frame-src']).toContain('https://*.paddle.com');

    const indexHtml = readFileSync(resolve(ROOT, 'index.html'), 'utf8');
    const inlineScripts = [...indexHtml.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
    expect(inlineScripts.length).toBeGreaterThan(0);
    for (const [, body] of inlineScripts) {
      const digest = createHash('sha256').update(body, 'utf8').digest('base64');
      expect(directives['script-src']).toContain(`'sha256-${digest}'`);
    }
  });
});
