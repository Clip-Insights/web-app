import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { pageTitle } from '../utils/pageTitle';

let activeOverride = null;

// Keeps document.title in step with the route. index.html's <title> stays as the
// fallback shown before the app loads; pages with data-driven titles (such as a
// folder view) can pass an override once loaded without being overwritten by TitledRoutes.
export default function useDocumentTitle(customTitle) {
  const { pathname } = useLocation();
  const isChildCaller = arguments.length > 0;
  const trimmed = typeof customTitle === 'string' ? customTitle.trim() : '';

  useEffect(() => {
    if (isChildCaller) {
      if (trimmed) {
        activeOverride = { pathname, title: trimmed };
        document.title = pageTitle(pathname, trimmed);
        return () => {
          if (activeOverride?.pathname === pathname && activeOverride?.title === trimmed) {
            activeOverride = null;
          }
        };
      }
      document.title = pageTitle(pathname);
      return undefined;
    }
    if (activeOverride?.pathname === pathname) return undefined;
    document.title = pageTitle(pathname);
    return undefined;
  }, [isChildCaller, pathname, trimmed]);
}
