import { Link, useNavigate } from 'react-router';
import { BookOpen, CircleUserRound, Settings, CreditCard, LogOut } from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const itemClass = 'min-h-11 gap-3 px-3';

// Radix handles keyboard navigation, Escape, outside clicks and focus return.
export default function AccountMenu() {
  const { logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  if (!isAuthenticated) return <Button asChild variant="ghost"><Link to="/login">Sign in</Link></Button>;
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Your account" className="rounded-full text-muted-foreground">
          <CircleUserRound className="size-[25px]" strokeWidth={1.3} aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 p-2">
        <DropdownMenuItem asChild className={itemClass}><Link to="/settings"><Settings aria-hidden="true" />Account settings</Link></DropdownMenuItem>
        <DropdownMenuItem asChild className={itemClass}><Link to="/pricing"><CreditCard aria-hidden="true" />Plans & billing</Link></DropdownMenuItem>
        <DropdownMenuItem asChild className={itemClass}><Link to="/get-started"><BookOpen aria-hidden="true" />Get started</Link></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className={itemClass} onSelect={async () => { await logout(); navigate('/login'); }}>
          <LogOut aria-hidden="true" />Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
