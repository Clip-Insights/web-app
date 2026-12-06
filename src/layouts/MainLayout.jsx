import { Outlet, useLocation } from 'react-router';
import { useEffect, useState } from 'react';
import Sidebar from '../components/Sidebar/Sidebar';
import { SidebarProvider } from '@/components/ui/sidebar';
import Header from '../components/Header/Header';
import routeMeta from '../utils/routeMeta';
import { useAuth } from '../context/useAuth';
import { fetchMyPlan } from '../services/planService';

function MainLayout() {
  const location = useLocation();
  const { isAuthenticated, authRequest } = useAuth();
  const [packagePlan, setPackagePlan] = useState(null);
  const [planLoading, setPlanLoading] = useState(isAuthenticated);

  const hideSidebarRoutes = ['/login', '/signup', '/reset-password'];
  const shouldHideSidebar = hideSidebarRoutes.includes(location.pathname) || location.pathname.startsWith('/reset-password/');

  // The header badge shows the user's real plan (from the backend), not a placeholder.
  useEffect(() => {
    if (!isAuthenticated) {
      setPackagePlan(null);
      setPlanLoading(false);
      return;
    }
    let cancelled = false;
    setPlanLoading(true);
    fetchMyPlan(authRequest)
      .then((data) => {
        if (!cancelled && data?.plan) setPackagePlan({ name: data.plan.name });
      })
      // Only the message: an axios error's config holds the Bearer token.
      .catch((error) => console.error('Error fetching plan for header:', error.message))
      .finally(() => { if (!cancelled) setPlanLoading(false); });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, authRequest]);

  // Sort keys so more specific routes match first.
  const sortedKeys = Object.keys(routeMeta).sort((a, b) => b.length - a.length);
  const matchedKey = sortedKeys.find(key =>
    location.pathname.startsWith(key)
  );
  const meta = routeMeta[matchedKey] || { title: 'Page', subtitle: '' };

  if (shouldHideSidebar) {
    return <main className="min-h-screen bg-background text-foreground"><Outlet /></main>;
  }

  // On desktop the sidebar is always shown, so `open` is fixed and shadcn's
  // collapse shortcut (Ctrl/Cmd+B) does nothing; there would be no button to bring
  // it back. On phones SidebarProvider manages the slide-in sheet by itself.
  return (
    <SidebarProvider open onOpenChange={() => {}} style={{ '--sidebar-width': '15rem' }} className="bg-background text-foreground">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header title={meta.title} packagePlan={packagePlan} planLoading={planLoading} />
        <main className="flex-1 p-4 sm:p-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </SidebarProvider>
  );
}

export default MainLayout;
