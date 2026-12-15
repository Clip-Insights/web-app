import { useState } from 'react';
import { Outlet } from 'react-router';
import Sidebar from '../components/Sidebar/Sidebar';
import { SidebarProvider } from '@/components/ui/sidebar';
import Header from '../components/Header/Header';
import { AccountUsageProvider } from '../context/AccountUsageContext';
import { LibraryProvider } from '../context/LibraryContext';
import CommandPalette from '../components/CommandPalette/CommandPalette';
import useCommandPaletteHotkey from '../components/CommandPalette/useCommandPaletteHotkey';

// The signed-in shell: sidebar, header and search. MainLayout loads it on its own,
// so sign-in, sign-up and the other public pages do not download it.
export default function Workspace() {
  const [searchOpen, setSearchOpen] = useState(false);
  useCommandPaletteHotkey(setSearchOpen, true);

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
          <main className="workspace flex-1 p-4 sm:p-6 lg:px-8">
            <Outlet />
          </main>
        </div>
      </SidebarProvider>
      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
      </LibraryProvider>
    </AccountUsageProvider>
  );
}
