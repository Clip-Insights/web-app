import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Files, Folder, BookOpen, CreditCard, LogOut, CircleHelp, ArrowUpRight, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '@/components/ui/button';
import {
  Sidebar as SidebarRoot,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  useSidebar,
} from '@/components/ui/sidebar';

const destinations = [
  { label: 'Dashboard', path: '/', icon: LayoutDashboard, end: true },
  { label: 'Files', path: '/files', icon: Files },
  { label: 'Folders', path: '/folders', icon: Folder },
  { label: 'Get started', path: '/get-started', icon: BookOpen },
  { label: 'Pricing', path: '/pricing', icon: CreditCard },
];

// 44px rows keep every item an easy touch target.
const itemClass = 'h-11 gap-3 px-3 text-sidebar-foreground/80 [&_svg]:size-[18px]';

// Must render inside <SidebarProvider> (see MainLayout). On desktop it is a fixed
// column; on phones shadcn turns it into a slide-in sheet, which traps focus,
// closes on Escape and returns focus to the menu button.
export default function Sidebar() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { isMobile, setOpenMobile } = useSidebar();
  const close = () => setOpenMobile(false);

  return (
    <SidebarRoot mobileTitle="Workspace navigation" mobileDescription="Move between the pages of your workspace.">
      <SidebarHeader className="min-h-16 flex-row items-center justify-between px-6 py-0">
        <a href="https://clipinsights.org" aria-label="Clip Insights home" className="rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <img src="/Logo/wordmark.svg" alt="Clip Insights" className="w-40" />
        </a>
        {isMobile && (
          <Button variant="ghost" size="icon" aria-label="Close navigation" onClick={close} className="-mr-3 text-muted-foreground">
            <X className="size-5" />
          </Button>
        )}
      </SidebarHeader>

      <SidebarContent>
        <nav aria-label="Workspace navigation">
          <SidebarGroup className="px-3 py-8">
            <SidebarGroupLabel className="mb-3 h-auto px-3 text-[10px] font-semibold tracking-widest text-muted-foreground uppercase">Your workspace</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {destinations.map(({ label, path, icon: Icon, end }) => (
                  <SidebarMenuItem key={path}>
                    {/* NavLink marks the current page with aria-current="page"; style from that. */}
                    <SidebarMenuButton asChild className={`${itemClass} font-medium aria-[current=page]:bg-sidebar-accent aria-[current=page]:text-sidebar-primary`}>
                      <NavLink to={path} end={end} onClick={close}>
                        <Icon strokeWidth={1.6} aria-hidden="true" />
                        <span>{label}</span>
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </nav>
      </SidebarContent>

      <SidebarFooter className="px-3 pt-0 pb-5">
        <SidebarSeparator className="mx-0 mb-1" />
        <SidebarMenu className="gap-1">
          <SidebarMenuItem>
            <SidebarMenuButton asChild className={itemClass}>
              <a href="https://clipinsights.org/contact" target="_blank" rel="noopener noreferrer">
                <CircleHelp aria-hidden="true" />
                <span className="flex-1">Help & support</span>
                <ArrowUpRight className="size-3.5!" aria-hidden="true" />
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton className={itemClass} onClick={async () => { close(); await logout(); navigate('/login'); }}>
              <LogOut aria-hidden="true" />
              <span>Sign out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </SidebarRoot>
  );
}
