import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { pageTitle } from '../utils/pageTitle';

// Keeps document.title in step with the route. index.html's <title> stays as the
// fallback shown before the app loads.
export default function useDocumentTitle() {
  const { pathname } = useLocation();
  useEffect(() => { document.title = pageTitle(pathname); }, [pathname]);
}
