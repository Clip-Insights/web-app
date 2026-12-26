import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { ChevronDown, ChevronUp, Maximize, Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { loadPdfEngine } from '@/services/pdfService';

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.25;
const MAX_CANVAS_PIXELS = 16_000_000;
const MAX_CANVAS_DIMENSION = 8192;
const controlSize = '[@media(pointer:coarse)]:size-11';

function PdfPage({ pdf, number, width, ratio, originalColors, onError }) {
  const element = useRef(null);
  const canvas = useRef(null);
  const [near, setNear] = useState(false);
  const [pageRatio, setPageRatio] = useState(null);
  const [paintedWidth, setPaintedWidth] = useState(0);

  useEffect(() => {
    const target = element.current;
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), {
      root: target.closest('[data-pdf-scroll]'),
      rootMargin: '350px 0px',
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!near || !width) return undefined;
    const surface = canvas.current;
    let active = true;
    let renderTask;

    async function paint() {
      try {
        const page = await pdf.getPage(number);
        if (!active) return;
        const base = page.getViewport({ scale: 1 });
        setPageRatio(base.width / base.height);
        const viewport = page.getViewport({ scale: width / base.width });
        const pixels = Math.min(
          window.devicePixelRatio || 1,
          Math.sqrt(MAX_CANVAS_PIXELS / (viewport.width * viewport.height)),
          MAX_CANVAS_DIMENSION / Math.max(viewport.width, viewport.height)
        );
        surface.width = Math.max(1, Math.floor(viewport.width * pixels));
        surface.height = Math.max(1, Math.floor(viewport.height * pixels));
        renderTask = page.render({ canvas: surface, viewport, transform: [pixels, 0, 0, pixels, 0, 0] });
        await renderTask.promise;
        if (active) setPaintedWidth(width);
      } catch (error) {
        if (active) onError(error);
      }
    }

    setPaintedWidth(0);
    paint();
    return () => {
      active = false;
      renderTask?.cancel();
      surface.width = surface.height = 0;
    };
  }, [near, number, onError, pdf, width]);

  const painted = near && paintedWidth === width && width > 0;
  return (
    <div className="shrink-0 last:min-h-[calc(100cqh-0.75rem)]" style={{ width: width || '100%' }}>
      <div
        ref={element}
        className="relative overflow-hidden rounded-sm bg-card shadow-sm ring-1 ring-foreground/10"
        style={{ aspectRatio: pageRatio ?? ratio }}
      >
        {!painted && <PageSkeleton label={`Loading page ${number}`} />}
        {near && (
          <canvas
            ref={canvas}
            role="img"
            aria-label={`Page ${number}`}
            aria-hidden={!painted}
            className={cn('block size-full', !painted && 'invisible', !originalColors && 'dark:brightness-[.85]')}
          />
        )}
      </div>
    </div>
  );
}
PdfPage.propTypes = {
  pdf: PropTypes.object.isRequired,
  number: PropTypes.number.isRequired,
  width: PropTypes.number.isRequired,
  ratio: PropTypes.number.isRequired,
  originalColors: PropTypes.bool.isRequired,
  onError: PropTypes.func.isRequired,
};

function PageSkeleton({ label }) {
  return (
    <div role="status" aria-label={label} className="absolute inset-0 space-y-4 p-[8%] motion-safe:animate-pulse">
      <div aria-hidden="true" className="h-4 w-3/5 rounded bg-muted" />
      <div aria-hidden="true" className="aspect-video rounded bg-muted" />
      <div aria-hidden="true" className="h-2.5 w-11/12 rounded bg-muted" />
      <div aria-hidden="true" className="h-2.5 w-4/5 rounded bg-muted" />
    </div>
  );
}
PageSkeleton.propTypes = { label: PropTypes.string.isRequired };

export default function PdfReader({ url, onError, renderMore }) {
  const [document, setDocument] = useState(null);
  const [page, setPage] = useState(1);
  const [draftPage, setDraftPage] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [fitWidth, setFitWidth] = useState(0);
  const [originalColors, setOriginalColors] = useState(false);
  const scrollArea = useRef(null);
  const fitArea = useRef(null);
  const zoomAnchor = useRef(null);

  useEffect(() => {
    let active = true;
    let task;

    async function open() {
      try {
        if (!url) throw new Error('Missing PDF URL');
        const engine = await loadPdfEngine();
        if (!active) return;
        task = engine.getDocument({ url, stopAtErrors: true });
        const pdf = await task.promise;
        const firstPage = await pdf.getPage(1);
        if (!active) return;
        const viewport = firstPage.getViewport({ scale: 1 });
        setDocument({ pdf, ratio: viewport.width / viewport.height });
      } catch (error) {
        if (active) onError(error);
      }
    }

    open();
    return () => {
      active = false;
      task?.destroy().catch(() => {});
    };
  }, [onError, url]);

  useEffect(() => {
    const target = fitArea.current;
    const resize = () => setFitWidth(target.clientWidth);
    const observer = new ResizeObserver(resize);
    observer.observe(target);
    resize();
    return () => observer.disconnect();
  }, []);

  const total = document?.pdf.numPages ?? 0;
  const goToPage = (number) => {
    if (!total || !Number.isInteger(number)) return;
    const next = Math.min(total, Math.max(1, number));
    const view = scrollArea.current;
    const target = view.firstElementChild.children[next - 1];
    view.scrollTop = target.offsetTop - view.firstElementChild.offsetTop;
    setPage(next);
  };
  const trackPage = (event) => {
    const view = event.currentTarget;
    const pages = view.firstElementChild;
    if (!total) return;
    if (view.scrollTop === 0) {
      setPage(1);
      return;
    }
    const position = view.scrollTop + pages.offsetTop + 8;
    let start = 0;
    let end = total - 1;
    while (start < end) {
      const middle = Math.ceil((start + end) / 2);
      if (pages.children[middle].offsetTop <= position) start = middle;
      else end = middle - 1;
    }
    setPage(start + 1);
  };
  const changeZoom = (next) => {
    if (!total || next === zoom) return;
    zoomAnchor.current = page;
    setZoom(next);
  };

  useLayoutEffect(() => {
    const anchor = zoomAnchor.current;
    if (anchor == null) return;
    zoomAnchor.current = null;
    const view = scrollArea.current;
    const pages = view.firstElementChild;
    view.scrollTop = pages.children[anchor - 1].offsetTop - pages.offsetTop;
    if (zoom === 1) view.scrollLeft = 0;
  }, [zoom]);

  const zoomOut = () => changeZoom(Math.max(ZOOM_MIN, zoom - ZOOM_STEP));
  const zoomIn = () => changeZoom(Math.min(ZOOM_MAX, zoom + ZOOM_STEP));
  const onKeyDown = (event) => {
    if (event.key === 'Escape') return;
    event.stopPropagation();
    if (event.ctrlKey || event.metaKey || event.altKey || event.target.tagName === 'INPUT') return;
    const shortcuts = {
      PageUp: () => goToPage(page - 1),
      PageDown: () => goToPage(page + 1),
      '+': zoomIn,
      '-': zoomOut,
      0: () => changeZoom(1),
    };
    if (!Object.hasOwn(shortcuts, event.key)) return;
    event.preventDefault();
    shortcuts[event.key]();
  };

  const compact = Boolean(renderMore);
  const buttonSize = compact ? 'size-11 shrink-0' : controlSize;
  const toggleColors = () => setOriginalColors((value) => !value);

  return (
    <section aria-label="PDF reader" onKeyDown={onKeyDown} className="flex min-h-0 flex-1 flex-col border-t">
      <div
        role="group"
        aria-label="PDF controls"
        className={cn(
          'flex items-center border-b bg-card',
          compact ? 'justify-between px-1' : 'flex-wrap gap-x-2 gap-y-1 px-2 py-1.5'
        )}
      >
        <div className={cn('flex min-w-0 items-center', !compact && 'gap-0.5')}>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Previous page"
            title="Previous page (Page Up)"
            disabled={!total || page <= 1}
            onClick={() => goToPage(page - 1)}
            className={buttonSize}
          >
            <ChevronUp aria-hidden="true" />
          </Button>
          <form
            className={cn('flex min-w-0 items-center text-xs tabular-nums text-muted-foreground', !compact && 'gap-1')}
            onSubmit={(event) => {
              event.preventDefault();
              if (draftPage?.trim()) goToPage(Number(draftPage));
              setDraftPage(null);
            }}
          >
            <input
              aria-label="Page number"
              type="text"
              inputMode="numeric"
              disabled={!total}
              value={draftPage ?? (total ? page : '')}
              onChange={(event) => setDraftPage(event.target.value)}
              onBlur={() => setDraftPage(null)}
              className={cn(
                'shrink-0 rounded-md border bg-background px-0.5 text-center text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring',
                compact ? 'size-11' : 'h-8 w-10 [@media(pointer:coarse)]:size-11'
              )}
            />
            <span
              aria-live="polite"
              className={compact ? 'truncate' : undefined}
              title={compact ? `of ${total || '–'} pages` : undefined}
            >
              / {total || '–'}
            </span>
          </form>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Next page"
            title="Next page (Page Down)"
            disabled={!total || page >= total}
            onClick={() => goToPage(page + 1)}
            className={buttonSize}
          >
            <ChevronDown aria-hidden="true" />
          </Button>
        </div>
        <div className={cn('flex min-w-0 items-center', !compact && 'gap-0.5')}>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Zoom out"
            title="Zoom out (−)"
            disabled={!total || zoom <= ZOOM_MIN}
            onClick={zoomOut}
            className={buttonSize}
          >
            <Minus aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Zoom in"
            title="Zoom in (+)"
            disabled={!total || zoom >= ZOOM_MAX}
            onClick={zoomIn}
            className={buttonSize}
          >
            <Plus aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size={compact ? 'icon-sm' : 'sm'}
            aria-label="Fit width"
            title={compact ? 'Fit width' : undefined}
            aria-pressed={zoom === 1}
            disabled={!total}
            onClick={() => changeZoom(1)}
            className={cn('text-xs aria-pressed:bg-muted', compact ? buttonSize : '[@media(pointer:coarse)]:min-h-11')}
          >
            {compact ? <Maximize aria-hidden="true" /> : 'Fit width'}
          </Button>
        </div>
        {renderMore ? (
          renderMore({ originalColors, toggleColors, colorsAvailable: Boolean(total) })
        ) : (
          <Button
            variant="ghost"
            size="sm"
            aria-pressed={originalColors}
            disabled={!total}
            onClick={toggleColors}
            className="ml-auto hidden text-xs aria-pressed:bg-muted dark:inline-flex [@media(pointer:coarse)]:min-h-11"
          >
            Original colors
          </Button>
        )}
      </div>
      <div
        ref={scrollArea}
        data-pdf-scroll
        tabIndex={0}
        aria-label="PDF pages"
        role="region"
        onScroll={trackPage}
        className="relative min-h-0 flex-1 overflow-auto overscroll-contain bg-muted/50 [container-type:size] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <div ref={fitArea} className="mx-3 my-3 flex flex-col gap-3 [align-items:safe_center]">
          {document ? (
            Array.from({ length: total }, (_, index) => (
              <PdfPage
                key={index}
                pdf={document.pdf}
                number={index + 1}
                width={Math.floor(fitWidth * zoom)}
                ratio={document.ratio}
                originalColors={originalColors}
                onError={onError}
              />
            ))
          ) : (
            <div className="relative aspect-[.77] w-full rounded-sm bg-card">
              <PageSkeleton label="Loading PDF" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
PdfReader.propTypes = { url: PropTypes.string, onError: PropTypes.func.isRequired, renderMore: PropTypes.func };
