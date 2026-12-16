import { useEffect, useLayoutEffect } from 'react';
import { useLocation } from 'react-router';
import { pageTitle } from '../utils/pageTitle';

// The route's title. index.html's <title> stays as the fallback shown before the
// app loads. A layout effect runs before every passive effect in the same commit,
// so a page that names itself with useDocumentTitle always has the last word.
export function useRouteTitle() {
  const { pathname } = useLocation();
  useLayoutEffect(() => { document.title = pageTitle(pathname); }, [pathname]);
}

// A data-driven title for the page on screen, such as a folder's name. An empty
// title (still loading, not found) falls back to the route's title.
export default function useDocumentTitle(title) {
  const { pathname } = useLocation();
  const custom = typeof title === 'string' ? title.trim() : '';
  useEffect(() => { document.title = pageTitle(pathname, custom); }, [pathname, custom]);
}
