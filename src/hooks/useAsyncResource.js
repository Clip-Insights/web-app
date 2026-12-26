import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export default function useAsyncResource(load) {
  const [request, setRequest] = useState({ attempt: 0, quiet: false });
  const [resource, setResource] = useState({ status: 'loading', data: null });
  const waiting = useRef([]);
  const settle = (ok) => {
    const done = waiting.current;
    waiting.current = [];
    done.forEach((resolve) => resolve(ok));
  };
  useEffect(() => {
    let active = true;
    if (!request.quiet) setResource({ status: 'loading', data: null });
    load()
      .then((data) => {
        if (active) {
          setResource({ status: 'ready', data });
          settle(true);
        }
      })
      .catch(() => {
        if (active) {
          if (!request.quiet) setResource({ status: 'error', data: null });
          settle(false);
        }
      });
    return () => {
      active = false;
    };
  }, [load, request]);
  const retry = useCallback(() => setRequest((current) => ({ attempt: current.attempt + 1, quiet: false })), []);
  const refresh = useCallback(
    () =>
      new Promise((resolve) => {
        waiting.current.push(resolve);
        setRequest((current) => ({ attempt: current.attempt + 1, quiet: true }));
      }),
    []
  );
  return useMemo(() => ({ ...resource, retry, refresh }), [resource, retry, refresh]);
}
