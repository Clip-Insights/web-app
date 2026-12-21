import { useState } from 'react';
import { Outlet } from 'react-router';
import Sidebar from '../components/Sidebar/Sidebar';
import { SidebarProvider } from '@/components/ui/sidebar';
import Header from '../components/Header/Header';
import { AccountProfileProvider } from '../context/AccountProfileContext';
import { AccountUsageProvider } from '../context/AccountUsageContext';
import { LibraryProvider } from '../context/LibraryContext';
import CommandPalette from '../components/CommandPalette/CommandPalette';
import useCommandPaletteHotkey from '../components/CommandPalette/useCommandPaletteHotkey';

// shadcn's SidebarProvider saves the choice in this cookie but leaves reading it to the app.
const sidebarStartsOpen = () => !/(?:^|;\s*)sidebar_state=false(?:;|$)/.test(document.cookie);

// The signed-in shell: sidebar, header and search. MainLayout loads it on its own,
// so sign-in, sign-up and the other public pages do not download it.
export default function Workspace() {
  const [searchOpen, setSearchOpen] = useState(false);
  useCommandPaletteHotkey(setSearchOpen, true);

  // On desktop the sidebar collapses from the header button or Ctrl/Cmd+B. On
  // phones SidebarProvider manages the slide-in sheet by itself.
  return (
    <AccountProfileProvider>
      <AccountUsageProvider>
        <LibraryProvider>
          <SidebarProvider defaultOpen={sidebarStartsOpen()} style={{ '--sidebar-width': '15rem' }} className="bg-background text-foreground">
            <a
              href="#main-content"
              onClick={(event) => {
                const target = document.getElementById('main-content');
                if (target) {
                  event.preventDefault();
                  target.focus();
                  target.scrollIntoView?.({ block: 'start' });
                }
              }}
              className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-lg focus:border focus:border-border focus:bg-card focus:px-4 focus:text-sm focus:font-semibold focus:text-foreground focus:shadow-lg focus:outline-solid focus:outline-2 focus:outline-offset-2 focus:outline-ring"
            >
              Skip to content
            </a>
            <Sidebar />
            <div className="flex min-w-0 flex-1 flex-col">
              <Header onSearch={() => setSearchOpen(true)} />
              <main id="main-content" tabIndex={-1} className="workspace scroll-mt-20 flex-1 p-4 outline-none sm:p-6 lg:px-8">
                <Outlet />
              </main>
            </div>
            <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
          </SidebarProvider>
        </LibraryProvider>
      </AccountUsageProvider>
    </AccountProfileProvider>
  );
}
