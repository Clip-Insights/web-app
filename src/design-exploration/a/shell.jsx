/* eslint-disable react/prop-types -- throwaway prototype code, removed once a direction is chosen */
import { CircleHelp, CreditCard, Home, Library, LogOut, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ProtoLink, useProto } from '../shared';
import { user } from '../fixtures';

// Direction A: three destinations in a top bar on desktop, a bottom tab bar on
// phones. "Get started" and "Pricing" leave the primary nav: onboarding lives
// on Home until it's done, and plans are reached from usage and the account menu.
const NAV = [
  { to: 'dashboard', label: 'Home', icon: Home },
  { to: 'files', label: 'Library', icon: Library, also: ['folders'] },
  { to: 'pricing', label: 'Plans', icon: CreditCard },
];

export function AShell({ children, width = 'max-w-4xl', signedIn = true }) {
  const { page } = useProto();
  const isActive = (item) => item.to === page || item.also?.includes(page);
  return (
    <div className="min-h-screen bg-background pb-20 text-foreground sm:pb-0">
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
        <div className={`mx-auto flex h-16 items-center gap-8 px-5 sm:px-8 ${width === 'max-w-4xl' ? 'max-w-5xl' : 'max-w-6xl'}`}>
          <ProtoLink to="dashboard" className="flex shrink-0 items-center rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50" aria-label="Clip Insights home">
            <img src="/Logo/wordmark.svg" alt="Clip Insights" className="h-6 w-auto" />
          </ProtoLink>
          {signedIn && <nav aria-label="Main" className="hidden items-center gap-1 sm:flex">
            {NAV.map(item => (
              <ProtoLink key={item.to} to={item.to} aria-current={isActive(item) ? 'page' : undefined}
                className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:text-foreground aria-[current=page]:underline aria-[current=page]:decoration-primary aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-[22px]">
                {item.label}
              </ProtoLink>
            ))}
          </nav>}
          <div className="ml-auto flex items-center gap-2">
            {signedIn ? <AccountMenu /> : <Button asChild variant="ghost"><ProtoLink to="login">Sign in</ProtoLink></Button>}
          </div>
        </div>
      </header>
      <main className={`mx-auto px-5 py-8 sm:px-8 sm:py-12 ${width}`}>{children}</main>
      {signedIn && <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t bg-card pb-[env(safe-area-inset-bottom)] sm:hidden">
        {NAV.map(item => (
          <ProtoLink key={item.to} to={item.to} aria-current={isActive(item) ? 'page' : undefined} className="flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground aria-[current=page]:text-primary">
            <item.icon className="size-5" strokeWidth={1.75} aria-hidden="true" />{item.label}
          </ProtoLink>
        ))}
      </nav>}
    </div>
  );
}

function AccountMenu() {
  const { go } = useProto();
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-10 gap-2 rounded-full pl-1.5 pr-3" aria-label="Your account">
          <span className="flex size-7 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground">MO</span>
          <span className="hidden text-sm sm:inline">{user.name.split(' ')[0]}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60 p-1.5">
        <DropdownMenuLabel className="px-2.5 py-2"><span className="block text-sm font-medium">{user.name}</span><span className="block truncate text-xs font-normal text-muted-foreground">{user.email}</span></DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="min-h-10" onSelect={() => go('settings')}><Settings aria-hidden="true" />Account settings</DropdownMenuItem>
        <DropdownMenuItem className="min-h-10" onSelect={() => go('pricing')}><CreditCard aria-hidden="true" />Plans & billing</DropdownMenuItem>
        <DropdownMenuItem className="min-h-10" onSelect={() => go('get-started')}><CircleHelp aria-hidden="true" />How Clip Insights works</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="min-h-10" onSelect={() => go('login')}><LogOut aria-hidden="true" />Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function APageTitle({ title, description, action }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight">{title}</h1>
        {description && <p className="mt-2 text-[15px] leading-6 text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function AInlineError({ children, onRetry }) {
  return <div role="alert" className="flex flex-wrap items-center justify-between gap-3 border-y py-4 text-sm text-muted-foreground"><span>{children}</span><Button variant="outline" onClick={onRetry}>Try again</Button></div>;
}

