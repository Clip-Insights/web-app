import { Link } from 'react-router-dom';
import PropTypes from 'prop-types';
import { Menu } from 'lucide-react';
import AccountMenu from './AccountMenu';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useSidebar } from '@/components/ui/sidebar';

// Must render inside <SidebarProvider>; the menu button opens the sidebar on phones.
export default function Header({ title, packagePlan, planLoading = false }) {
  const { toggleSidebar } = useSidebar();
  return <header className="sticky top-0 z-40 border-b bg-card">
    <div className="flex min-h-16 items-center justify-between gap-4 px-4 sm:px-6 md:px-8">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" aria-label="Open navigation" onClick={toggleSidebar} className="md:hidden"><Menu className="size-[21px]" /></Button>
        <p className="text-sm font-medium text-muted-foreground">Workspace <span className="mx-3 text-border" aria-hidden="true">/</span><span className="text-foreground">{title}</span></p>
      </div>
      <div className="flex items-center gap-4">
        {planLoading
          ? <div role="status" aria-label="Loading current plan"><Skeleton aria-hidden="true" className="h-8 w-20" /></div>
          : packagePlan && <Badge asChild variant="outline" className="h-8 px-3 text-muted-foreground hover:border-primary hover:text-primary"><Link to="/pricing">{packagePlan.name} plan</Link></Badge>}
        <AccountMenu />
      </div>
    </div>
  </header>;
}
Header.propTypes = { planLoading: PropTypes.bool, title: PropTypes.string, packagePlan: PropTypes.shape({ name: PropTypes.string }) };
