import { Link, useNavigate } from 'react-router';
import { BookOpen, Settings, CreditCard, LogOut } from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import { useAccountProfile } from '@/context/useAccountProfile';
import { useAccountUsage } from '@/context/useAccountUsage';
import { Badge } from '@/components/ui/badge';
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

export default function AccountMenu() {
  const { logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const theme = useThemePreference();
  const profile = useAccountProfile();
  const plan = useAccountUsage()?.plan.data;
  if (!isAuthenticated)
    return (
      <Button asChild variant="ghost">
        <Link to="/login">Sign in</Link>
      </Button>
    );
  const name = profile?.name?.trim();
  const email = profile?.data?.email;
  const words = name?.match(/[\p{L}\p{M}]+/gu) ?? email?.split('@')[0].match(/[\p{L}\p{M}]+/gu) ?? [];
  const initials = Array.from(
    words
      .slice(0, 2)
      .map((word) => Array.from(word)[0])
      .join('')
      .toLocaleUpperCase()
  )
    .slice(0, 2)
    .join('');
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Your account" className="text-muted-foreground">
          <span
            aria-hidden="true"
            className="grid size-8 place-items-center rounded-full bg-[color-mix(in_srgb,var(--primary)_15%,var(--card))] text-xs font-semibold text-primary"
          >
            {initials || '?'}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="max-h-(--radix-dropdown-menu-content-available-height) w-64 overflow-y-auto p-2"
      >
        <DropdownMenuLabel className="grid min-w-0 gap-1 px-3 py-2">
          <span className="wrap-anywhere">{name || 'Your account'}</span>
          {email && (
            <span title={email} className="truncate text-xs font-normal text-muted-foreground">
              {email}
            </span>
          )}
          {profile?.status === 'error' && (
            <span className="text-xs font-normal text-muted-foreground">Profile unavailable</span>
          )}
          {plan && <Badge variant="secondary">{plan.name} plan</Badge>}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className={itemClass}>
          <Link to="/settings">
            <Settings aria-hidden="true" />
            Account settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={itemClass}>
          <Link to="/pricing">
            <CreditCard aria-hidden="true" />
            Plans & billing
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={itemClass}>
          <Link to="/get-started">
            <BookOpen aria-hidden="true" />
            Get started
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel id="account-theme-label" className="px-3">
          Theme
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme} onValueChange={setTheme} aria-labelledby="account-theme-label">
          {THEME_OPTIONS.map(({ value, label, Icon }) => (
            <DropdownMenuRadioItem key={value} value={value} className={itemClass}>
              <Icon aria-hidden="true" />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className={itemClass}
          onSelect={async () => {
            await logout();
            navigate('/login');
          }}
        >
          <LogOut aria-hidden="true" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
