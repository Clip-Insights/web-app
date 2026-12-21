import { afterEach, beforeEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(cleanup);

// Tests are offline: a request that no test mocked fails that test. Attempts are
// recorded as well as thrown, because app code often catches request errors.
// Assigned directly, not with vi.stubGlobal, so vi.unstubAllGlobals() restores the guard.
const unexpectedRequests = [];
function blockRequest(description) {
  unexpectedRequests.push(description);
  return new Error(`Unexpected network request in a test: ${description}. Mock the service or fetch.`);
}
globalThis.fetch = async (input) => { throw blockRequest(`fetch ${input?.url ?? input}`); };
const requestLines = new WeakMap();
const { open } = XMLHttpRequest.prototype;
XMLHttpRequest.prototype.open = function (method, url, ...rest) {
  requestLines.set(this, `XMLHttpRequest ${method} ${url}`);
  return open.call(this, method, url, ...rest);
};
XMLHttpRequest.prototype.send = function () { throw blockRequest(requestLines.get(this)); };
globalThis.WebSocket = class { constructor(url) { throw blockRequest(`WebSocket ${url}`); } };
beforeEach(() => { unexpectedRequests.length = 0; });
afterEach(() => {
  const requests = unexpectedRequests.splice(0);
  if (requests.length) throw new Error(`Unexpected network request in a test:\n  ${requests.join('\n  ')}\nMock the service or fetch.`);
});
HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };

// Node 25+ defines its own localStorage/sessionStorage globals, which are undefined
// unless Node runs with --localstorage-file. They hide jsdom's storage, so restore it.
for (const name of ['localStorage', 'sessionStorage']) {
  if (!globalThis[name]) {
    Object.defineProperty(globalThis, name, { value: globalThis.jsdom.window[name], configurable: true, writable: true });
  }
}

// Browser APIs jsdom lacks that Radix UI (menus, selects, dialogs) relies on.
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.setPointerCapture ??= () => {};
Element.prototype.releasePointerCapture ??= () => {};
Element.prototype.scrollIntoView ??= () => {};
// jsdom has no media queries. Report "no match" so the shadcn sidebar renders its
// desktop layout; tests that need the phone layout can override matchMedia/innerWidth.
window.matchMedia ??= (query) => ({
  matches: false, media: query, onchange: null,
  addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
});

// The Google button renders only with a client id, so give every test one.
vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'test-client-id');
