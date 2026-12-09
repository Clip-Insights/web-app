import { useCallback, useEffect, useMemo, useState } from 'react';

// `retry` starts over from a loading state (after an error). `refresh` refetches
// quietly: the current data stays on screen and a failed refresh keeps it.
export default function useAsyncResource(load) {
  const [request, setRequest] = useState({ attempt: 0, quiet: false });
  const [resource, setResource] = useState({ status: 'loading', data: null });
  useEffect(() => {
    let active = true;
    if (!request.quiet) setResource({ status: 'loading', data: null });
    load().then(data => { if (active) setResource({ status: 'ready', data }); })
      .catch(() => { if (active && !request.quiet) setResource({ status: 'error', data: null }); });
    return () => { active = false; };
  }, [load, request]);
  const retry = useCallback(() => setRequest(current => ({ attempt: current.attempt + 1, quiet: false })), []);
  const refresh = useCallback(() => setRequest(current => ({ attempt: current.attempt + 1, quiet: true })), []);
  return useMemo(() => ({ ...resource, retry, refresh }), [resource, retry, refresh]);
}
