import { lazy, Suspense, useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { useAuth } from '../context/useAuth';
import { Button } from '@/components/ui/button';
import SessionLoading from '../components/Loading/SessionLoading';
import BrandMark from '@/components/Brand/BrandMark';

const loadWorkspace = () => import('./Workspace');
const Workspace = lazy(loadWorkspace);
// A returning visitor with a saved session (AuthContext's "refresh" key) will need the
// workspace, so start downloading it now, alongside the page, rather than after it.
if (localStorage.getItem('refresh')) loadWorkspace();

function MainLayout() {
  const location = useLocation();
  const { isAuthenticated } = useAuth();

  const hideSidebarRoutes = ['/login', '/signup', '/reset-password'];
  const shouldHideSidebar = hideSidebarRoutes.includes(location.pathname) || location.pathname.startsWith('/reset-password/');

  // Sign-in, sign-up and password pages fetch the workspace a little after they appear,
  // once the browser is idle, so it is ready by the time the visitor signs in.
  useEffect(() => {
    if (!shouldHideSidebar) return undefined;
    const idle = window.requestIdleCallback ?? window.setTimeout;
    const timer = window.setTimeout(() => idle(loadWorkspace), 2000);
    return () => window.clearTimeout(timer);
  }, [shouldHideSidebar]);

  if (shouldHideSidebar) {
    return <main className="min-h-screen bg-background text-foreground"><Outlet /></main>;
  }

  // Public pages (get started) seen while signed out: the brand and a
  // way in, not a workspace sidebar whose links would bounce to sign-in.
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <header className="flex h-16 items-center justify-between gap-3 border-b border-border bg-card px-4 sm:px-6 lg:px-8">
          <a href="https://clipinsights.org" className="min-w-0 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"><BrandMark label="Clip Insights home" compact /></a>
          <nav aria-label="Account" className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm"><Link to={`/login${location.search}`}>Sign in</Link></Button>
            <Button asChild size="sm"><Link to={`/signup${location.search}`}>Create account</Link></Button>
          </nav>
        </header>
        <main className="workspace p-4 sm:p-6 lg:px-8"><Outlet /></main>
      </div>
    );
  }

  return <Suspense fallback={<SessionLoading />}><Workspace /></Suspense>;
}

export default MainLayout;
