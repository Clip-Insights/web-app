import { ProfileSkeleton, PlanDetailsSkeleton } from '../../components/Loading/Skeletons';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '@/components/ui/button';
import { fetchProfile } from '../../services/accountService';
import { fetchMyPlan, formatStorage } from '../../services/planService';

export default function Settings() {
  const { authRequest } = useAuth();
  const [profile, setProfile] = useState({ status: 'loading', data: null });
  const [plan, setPlan] = useState({ status: 'loading', data: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setProfile(previous => previous.status === 'error' ? { status: 'loading', data: null } : previous);
    setPlan(previous => previous.status === 'error' ? { status: 'loading', data: null } : previous);
    fetchProfile(authRequest)
      .then(value => { if (!cancelled) setProfile({status: 'ready', data: value}); })
      .catch(() => { if (!cancelled) setProfile({status: 'error', data: null}); });
    fetchMyPlan(authRequest)
      .then(value => { if (!cancelled) setPlan({status: 'ready', data: value.plan}); })
      .catch(() => { if (!cancelled) setPlan({status: 'error', data: null}); });
    return () => { cancelled = true; };
  }, [authRequest, attempt]);
  // Sections share the card surface used across the app.
  const card = 'rounded-xl bg-card p-6 ring-1 ring-foreground/10';
  return <div className="mx-auto max-w-4xl">
    <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Account settings</h1>
    <p className="mt-2 text-sm text-muted-foreground">Your account, security, and plan in one place.</p>
    <div className="mt-6 space-y-4">
      {(profile.status === 'error' || plan.status === 'error') && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-card p-5 ring-1 ring-foreground/10"><p className="text-sm text-muted-foreground">Some account details couldn’t be loaded.</p><Button variant="outline" onClick={() => setAttempt(value => value + 1)}>Retry</Button></div>}
      <section className={card} aria-labelledby="profile-heading">
        <h2 id="profile-heading" className="text-base font-semibold">Profile</h2>
        {profile.status === 'loading' ? <ProfileSkeleton /> : <dl className="mt-5 grid gap-5 text-sm sm:grid-cols-2"><div><dt className="text-xs text-muted-foreground">Name</dt><dd className="mt-1 wrap-break-word">{profile.data?.name || 'Unavailable'}</dd></div><div><dt className="text-xs text-muted-foreground">Email address</dt><dd className="mt-1 wrap-break-word">{profile.data?.email || 'Unavailable'}</dd></div></dl>}
      </section>
      <section className={`${card} flex flex-wrap items-center justify-between gap-4`} aria-labelledby="security-heading">
        <div><h2 id="security-heading" className="text-base font-semibold">Security</h2><p className="mt-2 text-sm text-muted-foreground">Request an email to reset your password.</p></div><Button asChild variant="outline"><Link to="/reset-password">Reset password<ArrowRight aria-hidden="true" /></Link></Button>
      </section>
      <section className={card} aria-labelledby="plan-heading">
        <div className="flex flex-wrap items-center justify-between gap-4"><div><h2 id="plan-heading" className="text-base font-semibold">Plan and usage</h2><p className="mt-2 text-sm text-muted-foreground">{plan.status === 'loading' ? '' : plan.data ? `${plan.data.name} plan` : 'Plan unavailable'}</p></div><Button asChild variant="outline"><Link to="/pricing">Plans & billing<ArrowRight aria-hidden="true" /></Link></Button></div>
        {plan.status === 'loading' ? <PlanDetailsSkeleton /> : plan.data && <dl className="mt-5 grid gap-5 border-t border-border pt-5 text-sm sm:grid-cols-3"><div><dt className="text-xs text-muted-foreground">Summaries + key points</dt><dd className="mt-1">{plan.data.daily_summaries} / 24 hours</dd></div><div><dt className="text-xs text-muted-foreground">Chat messages</dt><dd className="mt-1">{plan.data.daily_chat_messages} / 24 hours</dd></div><div><dt className="text-xs text-muted-foreground">Cloud storage</dt><dd className="mt-1">{formatStorage(plan.data.storage_limit_mb)}</dd></div></dl>}
        <Button asChild variant="link" className="mt-5 px-0"><Link to="/">View current usage<ArrowRight aria-hidden="true" /></Link></Button>
      </section>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">{[['Help & support','contact'],['Privacy policy','privacy']].map(([label,path]) => <a key={path} href={`https://clipinsights.org/${path}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-sm outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50">{label}<ArrowUpRight size={14} aria-hidden="true" /></a>)}</div>
    </div>
  </div>;
}
