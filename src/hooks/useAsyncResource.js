import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

// `retry` starts over from a loading state (after an error). `refresh` refetches
// quietly: the current data stays on screen and a failed refresh keeps it.
// `refresh` returns a promise that never rejects and resolves to whether the
// refetch succeeded, so a caller can wait for fresh data without polling.
export default function useAsyncResource(load) {
  const [request, setRequest] = useState({ attempt: 0, quiet: false });
  const [resource, setResource] = useState({ status: 'loading', data: null });
  const waiting = useRef([]);
  // A superseded request leaves its waiters for the newer one to settle.
  const settle = ok => { const done = waiting.current; waiting.current = []; done.forEach(resolve => resolve(ok)); };
  useEffect(() => {
    let active = true;
    if (!request.quiet) setResource({ status: 'loading', data: null });
    load().then(data => { if (active) { setResource({ status: 'ready', data }); settle(true); } })
      .catch(() => { if (active) { if (!request.quiet) setResource({ status: 'error', data: null }); settle(false); } });
    return () => { active = false; };
  }, [load, request]);
  const retry = useCallback(() => setRequest(current => ({ attempt: current.attempt + 1, quiet: false })), []);
  const refresh = useCallback(() => new Promise(resolve => {
    waiting.current.push(resolve);
    setRequest(current => ({ attempt: current.attempt + 1, quiet: true }));
  }), []);
  return useMemo(() => ({ ...resource, retry, refresh }), [resource, retry, refresh]);
}
