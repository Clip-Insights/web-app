import { describe, expect, it } from 'vitest';
import { validateBuildEnv } from './buildEnv';

const check =
  (value, mode = 'production') =>
  () =>
    validateBuildEnv({ VITE_API_URL: value }, mode);

describe('validateBuildEnv', () => {
  it.each(['https://api.clipinsights.org', 'https://api.validation.invalid', 'https://api.example-backend.com:8443'])(
    'accepts %s',
    (value) => {
      expect(check(value)).not.toThrow();
    }
  );

  it.each([undefined, ''])('rejects a missing value (%s)', (value) => {
    expect(check(value)).toThrow(/VITE_API_URL is not set/);
  });

  it.each(['BACKEND_HOST_URL', 'api.clipinsights.org', 'https://', ' '])('rejects malformed %s', (value) => {
    expect(check(value)).toThrow(/not a valid URL/);
  });

  it.each(['/api', '/', '/v1', '?a=1', '#top'])('rejects anything after the origin: %s', (suffix) => {
    expect(check(`https://api.clipinsights.org${suffix}`)).toThrow(/bare origin/);
  });

  it.each([
    'http://localhost:8000',
    'https://localhost',
    'https://app.localhost',
    'http://127.0.0.1:1',
    'http://[::1]:8000',
    'http://0.0.0.0:8000',
    'https://api.test',
    'https://api.example',
    'https://example.com',
    'https://api.example.org',
  ])('rejects test or localhost origin %s', (value) => {
    expect(check(value)).toThrow(/test or localhost origin/);
  });

  it.each(['http://api.clipinsights.org', 'ftp://api.clipinsights.org'])('requires https: %s', (value) => {
    expect(check(value)).toThrow(/must use https/);
  });

  it('rejects credentials without printing them', () => {
    expect(check('https://user:hunter2@api.clipinsights.org')).toThrow(/must not contain credentials/);
    expect(check('https://user:hunter2@api.clipinsights.org')).not.toThrow(/hunter2/);
  });

  it('requires nothing in test mode', () => {
    expect(check(undefined, 'test')).not.toThrow();
  });
});
