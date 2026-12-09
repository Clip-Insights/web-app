import { useState } from 'react';
import PropTypes from 'prop-types';
import { NavLink, useNavigate } from 'react-router';
import { ArrowUpRight, BookOpen, CircleHelp, FileText, Folder, FolderPlus, LayoutDashboard, Library, LogOut, X } from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import { useAccountUsage } from '../../context/useAccountUsage';
import useLibrary from '../../hooks/useLibrary';
import RenamePopup from '../Cards/RenamePopup';
import { AllowanceLine } from '../Usage/Allowance';
import { Button } from '@/components/ui/button';
import {
  Sidebar as SidebarRoot,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarSeparator,
  useSidebar,
} from '@/components/ui/sidebar';
import { UNFILED, draggedIds, isFileDrag, sameId } from '@/lib/library';
import { cn } from '@/lib/utils';

// Rows are 44px on phones (easy touch targets) and 36px with a mouse.
const itemClass = 'h-11 gap-3 px-3 text-sidebar-foreground/80 md:h-9 [&_svg]:size-[18px]';
const current = 'aria-[current=page]:bg-sidebar-accent aria-[current=page]:font-medium aria-[current=page]:text-sidebar-primary';
const count = (value) => <span className="ml-auto shrink-0 pl-1 text-xs tabular-nums text-muted-foreground">{value}</span>;
const byName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });

// Must render inside <SidebarProvider> (see MainLayout). On desktop it is a fixed
// column; on phones shadcn turns it into a slide-in sheet, which traps focus,
// closes on Escape and returns focus to the menu button.
export default function Sidebar() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { isMobile, setOpenMobile } = useSidebar();
  const library = useLibrary();
  const account = useAccountUsage();
  const [creating, setCreating] = useState(false);
  const close = () => setOpenMobile(false);
  const signedIn = library && library.status !== 'idle';

  return (
    <SidebarRoot label="Workspace" description="Move between the pages of your workspace.">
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
          <SidebarGroup className="px-3 pt-4 pb-2">
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                <Item to="/" end icon={LayoutDashboard} label="Dashboard" onNavigate={close} />
                <Item to="/files" end icon={Library} label="All files" onNavigate={close} extra={library?.status === 'ready' && count(library.files.length)} />
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          {signedIn && (
            <SidebarGroup className="px-3 py-2">
              <SidebarGroupLabel asChild className="h-8 px-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                <NavLink to="/folders" end onClick={close} className="outline-none hover:text-foreground aria-[current=page]:text-sidebar-primary">Folders</NavLink>
              </SidebarGroupLabel>
              <SidebarGroupAction aria-label="New folder" title="New folder" onClick={() => setCreating(true)} className="top-3.5 right-4 size-7 md:size-6">
                <FolderPlus aria-hidden="true" />
              </SidebarGroupAction>
              <SidebarGroupContent>
                <FolderList library={library} onNavigate={close} />
              </SidebarGroupContent>
            </SidebarGroup>
          )}
        </nav>
      </SidebarContent>

      <SidebarFooter className="gap-0 px-3 pt-0 pb-5">
        <Allowances account={account} onNavigate={close} />
        <SidebarSeparator className="mx-0 my-1" />
        <SidebarMenu className="gap-0.5">
          <Item to="/get-started" icon={BookOpen} label="Get started" onNavigate={close} />
          <SidebarMenuItem>
            <SidebarMenuButton asChild className={itemClass}>
              <a href="https://clipinsights.org/contact" target="_blank" rel="noopener noreferrer">
                <CircleHelp aria-hidden="true" />
                <span className="flex-1">Help & support</span>
                <ArrowUpRight className="size-3.5!" aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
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

      {creating && (
        <RenamePopup fileName="" title="New folder" label="Folder name" submitLabel="Create folder" busyLabel="Creating…"
          onCancel={() => setCreating(false)}
          onRename={async (name) => { const folder = await library.createFolder(name); setCreating(false); close(); navigate(`/files/${folder.id}`); }} />
      )}
    </SidebarRoot>
  );
}

function Item({ to, end, icon: Icon, label, extra, onNavigate }) {
  return (
    <SidebarMenuItem>
      {/* NavLink marks the current page with aria-current="page"; style from that. */}
      <SidebarMenuButton asChild className={cn(itemClass, current)}>
        <NavLink to={to} end={end} onClick={onNavigate}>
          <Icon strokeWidth={1.6} aria-hidden="true" />
          <span className="truncate">{label}</span>
          {extra}
        </NavLink>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

/** Every folder, A to Z. Files dragged from the table can be dropped on one to move them. */
function FolderList({ library, onNavigate }) {
  const [target, setTarget] = useState(null);
  if (library.status === 'loading') {
    return <SidebarMenu role="status" aria-label="Loading folders">{[0, 1, 2].map(row => <SidebarMenuItem key={row}><SidebarMenuSkeleton showIcon /></SidebarMenuItem>)}</SidebarMenu>;
  }
  if (library.status === 'error' || library.foldersError) {
    return <p className="px-3 py-1 text-xs text-muted-foreground">Folders couldn’t load. <button type="button" onClick={library.retry} className="font-medium text-foreground underline underline-offset-2">Try again</button></p>;
  }
  const drop = (folderId) => ({
    onDragOver: (event) => { if (isFileDrag(event)) { event.preventDefault(); setTarget(folderId); } },
    onDragLeave: () => setTarget(null),
    onDrop: (event) => {
      event.preventDefault(); setTarget(null);
      const ids = draggedIds(event);
      // The move reports its own result in a toast.
      if (ids.length) library.move(ids, folderId).catch(() => {});
    },
  });
  return (
    <SidebarMenu className="gap-0.5">
      {library.folders.length === 0 && <li className="px-3 py-1 text-xs text-muted-foreground">No folders yet.</li>}
      {[...library.folders].sort(byName).map(folder => (
        <SidebarMenuItem key={folder.id} {...drop(folder.id)}>
          <SidebarMenuButton asChild className={cn(itemClass, current, sameId(target, folder.id) && 'ring-2 ring-primary')}>
            <NavLink to={`/files/${folder.id}`} onClick={onNavigate}>
              <Folder strokeWidth={1.6} aria-hidden="true" style={{ color: folder.tone }} />
              <span className="truncate" title={folder.name}>{folder.name}</span>
              {count(folder.items)}
            </NavLink>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
      {library.unfiledCount > 0 && <Item to={`/files/${UNFILED}`} icon={FileText} label="Not in a folder" onNavigate={onNavigate} extra={count(library.unfiledCount)} />}
    </SidebarMenu>
  );
}

/** What's left of each allowance, always in view, plus the plan and a way to change it. */
function Allowances({ account, onNavigate }) {
  const usage = account?.usage.data;
  const storage = account?.storage.data;
  const plan = account?.plan.data;
  if (!account) return null;
  const free = plan?.slug === 'free';
  return (
    <section aria-label="Allowances" className="space-y-3 px-3 pt-3 pb-3">
      {usage?.summary && <AllowanceLine label="Summaries" allowance={usage.summary} />}
      {usage?.chat && <AllowanceLine label="Chat" allowance={usage.chat} />}
      {storage && <AllowanceLine label="Storage" allowance={storage} />}
      {/* Always present, so the plans page is reachable even if the plan didn't load. */}
      <NavLink to="/pricing" onClick={onNavigate} className="flex min-h-9 items-center justify-between gap-2 rounded-md bg-secondary px-2.5 text-xs font-medium text-secondary-foreground outline-none hover:bg-secondary/70 focus-visible:ring-3 focus-visible:ring-ring/50">
        <span className="truncate">{plan ? `${plan.name} plan` : 'Plans and pricing'}</span>
        <span aria-hidden="true" className="shrink-0">{free ? 'Upgrade →' : '→'}</span>
        {free && <span className="sr-only">: see plans and upgrade</span>}
      </NavLink>
    </section>
  );
}

const iconType = PropTypes.elementType;
Item.propTypes = { to: PropTypes.string.isRequired, end: PropTypes.bool, icon: iconType.isRequired, label: PropTypes.string.isRequired, extra: PropTypes.node, onNavigate: PropTypes.func };
FolderList.propTypes = { library: PropTypes.object.isRequired, onNavigate: PropTypes.func };
Allowances.propTypes = { account: PropTypes.object, onNavigate: PropTypes.func };
