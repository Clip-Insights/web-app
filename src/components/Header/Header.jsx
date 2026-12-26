import { Link } from 'react-router';
import PropTypes from 'prop-types';
import { Menu, PanelLeft, Search } from 'lucide-react';
import AccountMenu from './AccountMenu';
import AllowanceSummary from '../Usage/AllowanceSummary';
import BrandMark from '@/components/Brand/BrandMark';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useSidebar } from '@/components/ui/sidebar';
import { useAccountUsage } from '../../context/useAccountUsage';
import { ariaKeys, searchKeys, sidebarKeys } from '@/lib/shortcuts';

export default function Header({ onSearch }) {
  const { state, toggleSidebar } = useSidebar();
  const expanded = state === 'expanded';
  const sidebarLabel = expanded ? 'Collapse sidebar' : 'Expand sidebar';
  const plan = useAccountUsage()?.plan;
  return (
    <header className="sticky top-0 z-40 border-b bg-card">
      <div className="flex min-h-16 items-center justify-between gap-1.5 px-2 sm:gap-4 sm:px-6 md:px-8">
        <div className="flex min-w-0 items-center gap-0.5 sm:gap-3">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Open navigation"
            onClick={toggleSidebar}
            className="md:hidden"
          >
            <Menu className="size-[21px]" />
          </Button>
          <Link
            to="/"
            className="flex min-h-11 items-center rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:hidden"
          >
            <BrandMark label="Clip Insights dashboard" compact />
          </Link>
          <TooltipProvider delayDuration={300}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={sidebarLabel}
                  aria-expanded={expanded}
                  aria-keyshortcuts={ariaKeys(sidebarKeys())}
                  onClick={toggleSidebar}
                  className="-ml-2 hidden text-muted-foreground aria-expanded:bg-transparent aria-expanded:text-muted-foreground aria-expanded:hover:bg-muted aria-expanded:hover:text-foreground md:inline-flex md:-ml-4"
                >
                  <PanelLeft aria-hidden="true" className="size-5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" align="start">
                {sidebarLabel}
                <span className="flex gap-0.5">
                  {sidebarKeys().map((key) => (
                    <Kbd key={key}>{key}</Kbd>
                  ))}
                </span>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          {!expanded && <AllowanceSummary compact />}
          {onSearch && (
            <>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Search"
                onClick={onSearch}
                className="text-muted-foreground sm:hidden"
              >
                <Search className="size-5" />
              </Button>
              <Button
                variant="outline"
                onClick={onSearch}
                aria-keyshortcuts={ariaKeys(searchKeys())}
                className="hidden h-9 w-64 justify-start gap-2 px-3 font-normal text-muted-foreground sm:flex lg:w-80"
              >
                <Search aria-hidden="true" />
                <span className="flex-1 text-left">Search files, folders and actions</span>
                <span aria-hidden="true" className="hidden gap-0.5 lg:flex">
                  {searchKeys().map((key) => (
                    <Kbd key={key}>{key}</Kbd>
                  ))}
                </span>
              </Button>
            </>
          )}
        </div>
        <div className="flex items-center gap-1 sm:gap-4">
          {plan?.status === 'loading' ? (
            <div role="status" aria-label="Loading current plan" className="md:hidden">
              <Skeleton aria-hidden="true" className="h-8 w-20" />
            </div>
          ) : (
            plan?.data && (
              <Badge
                asChild
                variant="outline"
                className="h-8 px-2 text-muted-foreground hover:border-primary hover:text-primary sm:px-3 md:hidden"
              >
                <Link to="/pricing">{plan.data.name} plan</Link>
              </Badge>
            )
          )}
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}
Header.propTypes = { onSearch: PropTypes.func };
