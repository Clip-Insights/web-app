import { useEffect, useLayoutEffect } from 'react';
import { useLocation } from 'react-router';
import { pageTitle } from '../utils/pageTitle';

export function useRouteTitle() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    document.title = pageTitle(pathname);
  }, [pathname]);
}

export default function useDocumentTitle(title) {
  const { pathname } = useLocation();
  const custom = typeof title === 'string' ? title.trim() : '';
  useEffect(() => {
    document.title = pageTitle(pathname, custom);
  }, [pathname, custom]);
}
