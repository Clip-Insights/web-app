import { Link, useNavigate } from 'react-router';
import { BookOpen, CircleUserRound, Settings, CreditCard, LogOut } from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useThemePreference } from '@/hooks/useTheme';
import { setTheme } from '@/lib/theme';
import { THEME_OPTIONS } from '@/lib/themeOptions';

const itemClass = 'min-h-11 gap-3 px-3';

// Radix handles keyboard navigation, Escape, outside clicks and focus return.
export default function AccountMenu() {
  const { logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const theme = useThemePreference();
  if (!isAuthenticated) return <Button asChild variant="ghost"><Link to="/login">Sign in</Link></Button>;
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Your account" className="text-muted-foreground">
          <CircleUserRound className="size-[25px]" strokeWidth={1.3} aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-(--radix-dropdown-menu-content-available-height) w-56 p-2">
        <DropdownMenuItem asChild className={itemClass}><Link to="/settings"><Settings aria-hidden="true" />Account settings</Link></DropdownMenuItem>
        <DropdownMenuItem asChild className={itemClass}><Link to="/pricing"><CreditCard aria-hidden="true" />Plans & billing</Link></DropdownMenuItem>
        <DropdownMenuItem asChild className={itemClass}><Link to="/get-started"><BookOpen aria-hidden="true" />Get started</Link></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel id="account-theme-label" className="px-3">Theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme} onValueChange={setTheme} aria-labelledby="account-theme-label">
          {THEME_OPTIONS.map(({ value, label, Icon }) => (
            <DropdownMenuRadioItem key={value} value={value} className={itemClass}><Icon aria-hidden="true" />{label}</DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem className={itemClass} onSelect={async () => { await logout(); navigate('/login'); }}>
          <LogOut aria-hidden="true" />Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
