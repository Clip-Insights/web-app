import { loadPdfEngine } from './pdfService';

const MAX_ACTIVE = 6;
const MAX_CACHED = 48;
const COVER_SIZE = 240;
const COVER_QUALITY = 0.82;
const covers = new Map();
const queue = [];
let active = 0;

async function renderCover(url, signal) {
  const engine = await loadPdfEngine();
  signal.throwIfAborted();
  const task = engine.getDocument({ url, stopAtErrors: true });
  let paint;
  let disposal;
  const dispose = () => {
    paint?.cancel();
    disposal ??= task.destroy().catch(() => {});
    return disposal;
  };
  signal.addEventListener('abort', dispose, { once: true });

  try {
    const pdf = await task.promise;
    const page = await pdf.getPage(1);
    signal.throwIfAborted();
    const size = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(1, COVER_SIZE / Math.max(size.width, size.height)) });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    paint = page.render({ canvas, viewport });
    await paint.promise;
    signal.throwIfAborted();
    const cover = canvas.toDataURL('image/webp', COVER_QUALITY);
    if (cover === 'data:,') throw new Error('Empty PDF cover');
    return cover;
  } finally {
    signal.removeEventListener('abort', dispose);
    await dispose();
  }
}

function startNext() {
  if (active >= MAX_ACTIVE || !queue.length) return;
  const run = queue.shift();
  active += 1;
  run().finally(() => {
    active -= 1;
    startNext();
  });
}

export function requestPdfCover(key, url, signal) {
  return new Promise((resolve) => {
    queue.push(async () => {
      try {
        signal.throwIfAborted();
        const cover = covers.get(key) ?? (await renderCover(url, signal));
        covers.delete(key);
        covers.set(key, cover);
        if (covers.size > MAX_CACHED) covers.delete(covers.keys().next().value);
        resolve(cover);
      } catch {
        resolve(null);
      }
    });
    startNext();
  });
}
