import { useState } from 'react';
import PropTypes from 'prop-types';
import { Link, useNavigate } from 'react-router';
import { ArrowUpRight, LogOut } from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import { useAccountUsage } from '../../context/useAccountUsage';
import { useAccountProfile } from '../../context/useAccountProfile';
import { Skeleton } from '../../components/Loading/Skeletons';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { Input } from '@/components/ui/input';
import { requestPasswordReset } from '../../services/accountService';
import { formatStorage } from '../../services/planService';
import { formatMegabytes } from '@/lib/allowance';
import { useThemePreference } from '@/hooks/useTheme';
import { setTheme } from '@/lib/theme';
import { THEME_OPTIONS } from '@/lib/themeOptions';
import { LIBRARY_SHORTCUTS, searchKeys, sidebarKeys } from '@/lib/shortcuts';

const NOT_LOADED = { status: 'loading', data: null };

function Section({ id, title, children, action }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`}>
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 id={`${id}-heading`} className="text-sm font-semibold">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
Section.propTypes = {
  id: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  children: PropTypes.node,
  action: PropTypes.node,
};

function Row({ label, children, loading = false }) {
  return (
    <div className="grid gap-1 border-b border-border px-4 py-3 last:border-0 sm:grid-cols-[160px_1fr] sm:items-center sm:gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 wrap-break-word">{loading ? <Skeleton className="h-4 w-44" /> : children}</dd>
    </div>
  );
}
Row.propTypes = { label: PropTypes.string.isRequired, children: PropTypes.node, loading: PropTypes.bool };

const panel = 'rounded-xl bg-card ring-1 ring-foreground/10 text-sm';

function Unavailable({ what, onRetry }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <span className="text-muted-foreground">{what} couldn’t load.</span>
      <Button size="sm" variant="outline" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
Unavailable.propTypes = { what: PropTypes.string.isRequired, onRetry: PropTypes.func };

function ThemeChoice() {
  const theme = useThemePreference();
  return (
    <fieldset aria-describedby="theme-hint" className="px-4 py-3">
      <legend className="sr-only">Theme</legend>
      <div className="grid grid-cols-3 gap-2 sm:max-w-md">
        {THEME_OPTIONS.map(({ value, label, Icon }) => (
          <label
            key={value}
            className="flex min-h-11 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-input px-2 py-2 text-muted-foreground transition-colors hover:bg-muted has-checked:border-primary has-checked:bg-secondary has-checked:font-medium has-checked:text-secondary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50 sm:flex-row sm:gap-2"
          >
            <input
              type="radio"
              name="theme"
              value={value}
              checked={theme === value}
              onChange={() => setTheme(value)}
              className="sr-only"
            />
            <Icon aria-hidden="true" className="size-4" />
            {label}
          </label>
        ))}
      </div>
      <p id="theme-hint" className="mt-2 text-xs text-muted-foreground">
        System follows your device. The choice also applies on clipinsights.org.
      </p>
    </fieldset>
  );
}

const NAME_LIMIT = 200;

function NameRow({ name, loading, onSave }) {
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const editing = draft !== null;
  const start = () => {
    setDraft(name ?? '');
    setError('');
  };
  const cancel = () => {
    setDraft(null);
    setError('');
  };
  const save = async (event) => {
    event.preventDefault();
    const value = draft.trim();
    if (!value) {
      setError('Enter a name.');
      return;
    }
    if (value.length > NAME_LIMIT) {
      setError(`Use ${NAME_LIMIT} characters or fewer.`);
      return;
    }
    if (value === name) {
      cancel();
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(value);
      setDraft(null);
    } catch {
      setError('Your name couldn’t be saved. Try again.');
    } finally {
      setSaving(false);
    }
  };
  return (
    <Row label="Name" loading={loading}>
      {editing ? (
        <form onSubmit={save} aria-label="Edit name" className="flex flex-wrap items-center gap-2">
          <Input
            autoFocus
            aria-label="Name"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'name-error' : undefined}
            value={draft}
            maxLength={NAME_LIMIT}
            autoComplete="name"
            disabled={saving}
            onChange={(event) => {
              setDraft(event.target.value);
              if (error) setError('');
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                cancel();
              }
            }}
            className="h-9 min-w-0 flex-1 basis-48"
          />
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
          <Button type="button" size="sm" variant="ghost" disabled={saving} onClick={cancel}>
            Cancel
          </Button>
          {error && (
            <p id="name-error" role="alert" className="basis-full text-destructive">
              {error}
            </p>
          )}
        </form>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <span className="min-w-0 wrap-break-word">{name || '—'}</span>
          <Button size="sm" variant="outline" onClick={start} aria-label="Edit name">
            Edit
          </Button>
        </div>
      )}
    </Row>
  );
}
NameRow.propTypes = { name: PropTypes.string, loading: PropTypes.bool, onSave: PropTypes.func.isRequired };

function PasswordReset({ email, loading }) {
  const [state, setState] = useState('idle');
  const send = async () => {
    setState('sending');
    try {
      await requestPasswordReset(email);
      setState('sent');
    } catch {
      setState('error');
    }
  };
  if (!loading && !email) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <span className="text-muted-foreground">Change your password with a link sent to your email.</span>
        <Button asChild size="sm" variant="outline">
          <Link to="/reset-password">Reset password</Link>
        </Button>
      </div>
    );
  }
  const message = {
    idle: (
      <>
        We’ll email a link to <span className="font-medium text-foreground">{email}</span> so you can choose a new
        password.
      </>
    ),
    sending: (
      <>
        Sending a link to <span className="font-medium text-foreground">{email}</span>…
      </>
    ),
    sent: (
      <>
        Link sent to <span className="font-medium text-foreground">{email}</span>. It can take a minute; check spam if
        it doesn’t arrive.
      </>
    ),
    error: <>The link couldn’t be sent. Check your connection and try again.</>,
  }[state];
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <p
        className="min-w-0 flex-1 text-muted-foreground"
        role={state === 'sent' || state === 'error' ? 'status' : undefined}
      >
        {loading ? <Skeleton className="h-4 w-64" /> : message}
      </p>
      <Button size="sm" variant="outline" disabled={loading || state === 'sending'} onClick={send}>
        {state === 'sent' ? 'Send again' : state === 'sending' ? 'Sending…' : 'Email me a link'}
      </Button>
    </div>
  );
}
PasswordReset.propTypes = { email: PropTypes.string, loading: PropTypes.bool };

export default function Settings() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const account = useAccountUsage();
  const profile = useAccountProfile();
  const plan = account?.plan ?? NOT_LOADED;
  const storage = account?.storage ?? NOT_LOADED;
  const [signingOut, setSigningOut] = useState(false);
  const { name, saveName } = profile;

  const signOut = async () => {
    setSigningOut(true);
    await logout();
    navigate('/login');
  };

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Settings</h1>
      <p className="mt-1 text-sm text-muted-foreground">Your profile, password, plan, appearance and session.</p>
      <div className="mt-6">
        <div className="space-y-8">
          <Section id="profile" title="Profile">
            <div className={panel}>
              {profile.status === 'error' ? (
                <Unavailable what="Your profile" onRetry={profile.retry} />
              ) : (
                <dl aria-busy={profile.status === 'loading'}>
                  <NameRow name={name} loading={profile.status === 'loading'} onSave={saveName} />
                  <Row label="Email" loading={profile.status === 'loading'}>
                    {profile.data?.email || '—'}
                  </Row>
                </dl>
              )}
            </div>
          </Section>

          <Section id="password" title="Password">
            <div className={panel}>
              <PasswordReset email={profile.data?.email} loading={profile.status === 'loading'} />
            </div>
          </Section>

          <Section
            id="plan"
            title="Plan"
            action={
              <Link
                to="/"
                className="inline-flex min-h-6 items-center rounded-sm text-sm text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                See usage
              </Link>
            }
          >
            <div className={panel}>
              {plan.status === 'error' ? (
                <Unavailable what="Plan details" onRetry={plan.retry} />
              ) : (
                <dl aria-busy={plan.status === 'loading'}>
                  <Row label="Plan" loading={plan.status === 'loading'}>
                    <span className="font-medium">{plan.data?.name}</span>
                    <Link
                      to="/pricing"
                      className="ml-3 inline-flex min-h-6 items-center rounded-sm text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      Compare plans
                    </Link>
                  </Row>
                  <Row label="AI per rolling 24 hours" loading={plan.status === 'loading'}>
                    {plan.data?.daily_summaries} summaries · {plan.data?.daily_chat_messages} chat messages
                  </Row>
                  <Row label="Storage" loading={plan.status === 'loading' || storage.status === 'loading'}>
                    {storage.data
                      ? `${formatMegabytes(storage.data.used)} of ${formatStorage(plan.data?.storage_limit_mb)} used`
                      : formatStorage(plan.data?.storage_limit_mb)}
                  </Row>
                  {plan.data?.max_file_size_mb != null && (
                    <Row label="Largest upload">{formatStorage(plan.data.max_file_size_mb)} per PDF</Row>
                  )}
                </dl>
              )}
            </div>
          </Section>

          <Section id="appearance" title="Appearance">
            <div className={panel}>
              <ThemeChoice />
            </div>
          </Section>

          <Section id="keyboard" title="Keyboard">
            <div className={panel}>
              <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
                <span>Search files, folders and pages from anywhere</span>
                <span className="flex gap-1">
                  {searchKeys().map((key) => (
                    <Kbd key={key}>{key}</Kbd>
                  ))}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
                <span>Show or hide the sidebar</span>
                <span className="flex gap-1">
                  {sidebarKeys().map((key) => (
                    <Kbd key={key}>{key}</Kbd>
                  ))}
                </span>
              </div>
              <p className="border-b border-border px-4 py-3 text-muted-foreground">
                The rest work in your file list. Press <Kbd>?</Kbd> there to see them any time.
              </p>
              <dl className="grid gap-x-8 px-4 py-2 sm:grid-cols-2">
                {LIBRARY_SHORTCUTS.map(([keys, label]) => (
                  <div key={label} className="flex items-center justify-between gap-3 py-1.5">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="flex gap-1">
                      {keys.map((key) => (
                        <Kbd key={key}>{key}</Kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </Section>

          <Section id="session" title="Session">
            <div className={`${panel} flex flex-wrap items-center justify-between gap-3 px-4 py-3`}>
              <span className="text-muted-foreground">You’re signed in on this browser.</span>
              <Button size="sm" variant="outline" disabled={signingOut} onClick={signOut}>
                <LogOut aria-hidden="true" />
                {signingOut ? 'Signing out…' : 'Sign out'}
              </Button>
            </div>
          </Section>

          <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-border pt-4 text-sm text-muted-foreground">
            {[
              ['Help & support', 'contact'],
              ['Privacy policy', 'privacy'],
            ].map(([label, path]) => (
              <a
                key={path}
                href={`https://clipinsights.org/${path}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-sm outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {label}
                <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
