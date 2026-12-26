import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { requestPdfCover } from '@/services/pdfCoverService';
import { cn } from '@/lib/utils';

export default function PdfCover({ accountId, file, children, className }) {
  const frame = useRef(null);
  const [cover, setCover] = useState(null);
  const key = JSON.stringify([accountId, file.id]);
  const url = file.path;

  useEffect(() => {
    if (accountId == null || !url || typeof IntersectionObserver === 'undefined') return undefined;
    let request;
    let finished = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) {
        request?.abort();
        request = null;
      } else if (!request && !finished) {
        const controller = new AbortController();
        request = controller;
        requestPdfCover(key, url, controller.signal).then((src) => {
          if (controller.signal.aborted) return;
          finished = true;
          if (src) setCover({ key, src });
        });
      }
    });
    observer.observe(frame.current);
    return () => {
      observer.disconnect();
      request?.abort();
    };
  }, [accountId, key, url]);

  return (
    <span
      ref={frame}
      aria-hidden="true"
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden rounded-md ring-1 ring-foreground/10',
        className
      )}
    >
      {cover?.key === key ? (
        <img
          src={cover.src}
          alt=""
          onError={() => setCover(null)}
          className="absolute inset-0 size-full object-cover object-top dark:brightness-[.85]"
        />
      ) : (
        children
      )}
    </span>
  );
}
PdfCover.propTypes = {
  accountId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  file: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    path: PropTypes.string,
  }).isRequired,
  children: PropTypes.node.isRequired,
  className: PropTypes.string,
};
