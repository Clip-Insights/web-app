import { useEffect, useRef, useState } from 'react';
import { fetchMyPlan } from '../services/planService';
import { readPendingActivation, storePendingActivation } from '../lib/pendingActivation';

const MAX_ACTIVATION_ATTEMPTS = 10;
const POLL_INTERVAL_MS = 2_000;

export default function usePlanActivation(authRequest, isAuthenticated, onConfirmed) {
  const [pending, setPending] = useState(readPendingActivation);
  const [status, setStatus] = useState('idle');
  const confirmed = useRef(onConfirmed);
  confirmed.current = onConfirmed;
  useEffect(() => {
    if (!isAuthenticated) {
      setStatus('idle');
      setPending(null);
      return;
    }
    if (!pending) return;
    let active = true;
    let timer;
    let attempts = 0;
    setStatus('checking');
    const check = async () => {
      let connected = true;
      try {
        const mine = await fetchMyPlan(authRequest);
        if (!active) return;
        if (mine?.plan?.slug === pending.slug) {
          storePendingActivation(null);
          setStatus('confirmed');
          setPending(null);
          await confirmed.current();
          return;
        }
      } catch {
        connected = false;
      }
      if (!active) return;
      attempts += 1;
      if (attempts >= MAX_ACTIVATION_ATTEMPTS) {
        setStatus(connected ? 'delayed' : 'error');
        return;
      }
      timer = setTimeout(check, POLL_INTERVAL_MS);
    };
    check();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [pending, authRequest, isAuthenticated]);
  const begin = (slug) => {
    const value = { slug, createdAt: Date.now() };
    storePendingActivation(value);
    setPending(value);
  };
  return {
    status,
    pending: Boolean(pending) && isAuthenticated,
    begin,
    retry: () => setPending((value) => (value ? { ...value } : value)),
  };
}
