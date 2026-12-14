import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { useAuth } from '../context/useAuth';
import { Button } from '@/components/ui/button';
import Sidebar from '../components/Sidebar/Sidebar';
import { SidebarProvider } from '@/components/ui/sidebar';
import Header from '../components/Header/Header';
import { AccountUsageProvider } from '../context/AccountUsageContext';
import { LibraryProvider } from '../context/LibraryContext';
import CommandPalette from '../components/CommandPalette/CommandPalette';
import useCommandPaletteHotkey from '../components/CommandPalette/useCommandPaletteHotkey';

function MainLayout() {
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const [searchOpen, setSearchOpen] = useState(false);

  const hideSidebarRoutes = ['/login', '/signup', '/reset-password'];
  const shouldHideSidebar = hideSidebarRoutes.includes(location.pathname) || location.pathname.startsWith('/reset-password/');
  useCommandPaletteHotkey(setSearchOpen, isAuthenticated && !shouldHideSidebar);

  if (shouldHideSidebar) {
    return <main className="min-h-screen bg-background text-foreground"><Outlet /></main>;
  }

  // Public pages (get started) seen while signed out: the brand and a
  // way in, not a workspace sidebar whose links would bounce to sign-in.
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <header className="flex h-16 items-center justify-between gap-3 border-b border-border bg-card px-4 sm:px-6 lg:px-8">
          <a href="https://clipinsights.org" aria-label="Clip Insights home" className="rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"><img src="/Logo/wordmark.svg" alt="Clip Insights" className="h-7 w-auto" /></a>
          <nav aria-label="Account" className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm"><Link to={`/login${location.search}`}>Sign in</Link></Button>
            <Button asChild size="sm"><Link to={`/signup${location.search}`}>Create account</Link></Button>
          </nav>
        </header>
        <main className="p-4 sm:p-6 lg:px-8"><Outlet /></main>
      </div>
    );
  }

  // On desktop the sidebar is always shown, so `open` is fixed and shadcn's
  // collapse shortcut (Ctrl/Cmd+B) does nothing; there would be no button to bring
  // it back. On phones SidebarProvider manages the slide-in sheet by itself.
  return (
    <AccountUsageProvider>
      <LibraryProvider>
      <SidebarProvider open onOpenChange={() => {}} style={{ '--sidebar-width': '15rem' }} className="bg-background text-foreground">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Header onSearch={() => setSearchOpen(true)} />
          <main className="flex-1 p-4 sm:p-6 lg:px-8">
            <Outlet />
          </main>
        </div>
      </SidebarProvider>
      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
      </LibraryProvider>
    </AccountUsageProvider>
  );
}

export default MainLayout;
