import { useEffect } from 'react';
import PropTypes from 'prop-types';
import { useAuth } from './useAuth';
import { LibraryContext, useLibraryState } from '../hooks/useLibrary';

// The sidebar lists the folders and the pages list the files, so one provider
// loads the library once and every view changes together.
export function LibraryProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const library = useLibraryState({ enabled: Boolean(isAuthenticated) });
  const { refresh } = library;

  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refresh]);

  return <LibraryContext.Provider value={library}>{children}</LibraryContext.Provider>;
}

LibraryProvider.propTypes = { children: PropTypes.node };
