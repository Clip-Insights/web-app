import { Link } from 'react-router';
import PropTypes from 'prop-types';
import { Menu, PanelLeft, Search } from 'lucide-react';
import AccountMenu from './AccountMenu';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useSidebar } from '@/components/ui/sidebar';
import { useAccountUsage } from '../../context/useAccountUsage';
import { ariaKeys, searchKeys, sidebarKeys } from '@/lib/shortcuts';

// Must render inside <SidebarProvider>; the menu button opens the sidebar on phones.
export default function Header({ onSearch }) {
  const { state, toggleSidebar } = useSidebar();
  const expanded = state === 'expanded';
  const sidebarLabel = expanded ? 'Collapse sidebar' : 'Expand sidebar';
  const plan = useAccountUsage()?.plan;
  return <header className="sticky top-0 z-40 border-b bg-card">
    <div className="flex min-h-16 items-center justify-between gap-4 px-4 sm:px-6 md:px-8">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" aria-label="Open navigation" onClick={toggleSidebar} className="md:hidden"><Menu className="size-[21px]" /></Button>
        <TooltipProvider delayDuration={300}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={sidebarLabel} aria-expanded={expanded} aria-keyshortcuts={ariaKeys(sidebarKeys())} onClick={toggleSidebar} className="-ml-2 hidden text-muted-foreground aria-expanded:bg-transparent aria-expanded:text-muted-foreground aria-expanded:hover:bg-muted aria-expanded:hover:text-foreground md:inline-flex md:-ml-4">
                <PanelLeft aria-hidden="true" className="size-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" align="start">
              {sidebarLabel}
              <span className="flex gap-0.5">{sidebarKeys().map(key => <Kbd key={key}>{key}</Kbd>)}</span>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
        {onSearch && <>
          <Button variant="ghost" size="icon" aria-label="Search" onClick={onSearch} className="text-muted-foreground sm:hidden"><Search className="size-5" /></Button>
          <Button variant="outline" onClick={onSearch} aria-keyshortcuts={ariaKeys(searchKeys())} className="hidden h-9 w-64 justify-start gap-2 rounded-full px-3 font-normal text-muted-foreground sm:flex lg:w-80">
            <Search aria-hidden="true" /><span className="flex-1 text-left">Search files, folders, pages</span>
            <span aria-hidden="true" className="hidden gap-0.5 lg:flex">{searchKeys().map(key => <Kbd key={key}>{key}</Kbd>)}</span>
          </Button>
        </>}
      </div>
      <div className="flex items-center gap-4">
        {/* Phones only: from md up the sidebar already shows the plan and its usage. */}
        {plan?.status === 'loading'
          ? <div role="status" aria-label="Loading current plan" className="md:hidden"><Skeleton aria-hidden="true" className="h-8 w-20" /></div>
          : plan?.data && <Badge asChild variant="outline" className="h-8 px-3 text-muted-foreground hover:border-primary hover:text-primary md:hidden"><Link to="/pricing">{plan.data.name} plan</Link></Badge>}
        <AccountMenu />
      </div>
    </div>
  </header>;
}
Header.propTypes = { onSearch: PropTypes.func };
