/* eslint-disable react/prop-types -- throwaway prototype code, removed once a direction is chosen */
import { ArrowRight, ArrowUpRight, Check, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AShell, AInlineError } from './shell';
import { PdfGlyph, ProtoLink, Shimmer, greeting, relativeDay, title, useLibrary } from '../shared';
import { NOW, storageFor, usageFor, user } from '../fixtures';
import { formatResetTime } from '../../services/planService';

const STORE = 'https://chromewebstore.google.com/detail/clip-insights/ccgechmifoecebnimnccgahnoklklilj';

// Allowances as one readable sentence instead of two differently styled cards.
function Allowance({ state }) {
  const usage = usageFor(state);
  const storage = storageFor(state);
  const summariesLeft = usage.summary.limit - usage.summary.used;
  const chatsLeft = usage.chat.limit - usage.chat.used;
  if (state === 'limit') {
    return (
      <div className="rounded-xl border border-warning/30 bg-warning/5 p-5">
        <p className="flex items-start gap-3 text-[15px] leading-6"><Clock className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
          <span>You’ve used today’s AI allowance. Summaries come back {formatResetTime(usage.summary.resets_at, NOW.getTime())}, chat {formatResetTime(usage.chat.resets_at, NOW.getTime())}. Your storage is almost full: <strong className="font-semibold">{(storage.totalMb - storage.usedMb).toFixed(1)} MB</strong> left.</span>
        </p>
        <div className="mt-4 flex flex-wrap gap-3 pl-8"><Button asChild><ProtoLink to="pricing">See plans with more room</ProtoLink></Button><Button asChild variant="ghost"><ProtoLink to="files">Free up storage</ProtoLink></Button></div>
      </div>
    );
  }
  return (
    <p className="text-[15px] leading-7 text-muted-foreground">
      Today you have <strong className="font-semibold text-foreground">{summariesLeft} of {usage.summary.limit} summaries</strong> and <strong className={`font-semibold ${chatsLeft <= 3 ? 'text-warning' : 'text-foreground'}`}>{chatsLeft} of {usage.chat.limit} chat messages</strong> left, and <strong className="font-semibold text-foreground">{(storage.totalMb - storage.usedMb).toFixed(0)} MB</strong> of storage free on the <ProtoLink to="pricing" className="whitespace-nowrap font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-primary">Free plan</ProtoLink>.
    </p>
  );
}

function Onboarding({ done = [] }) {
  const steps = [
    { id: 'install', title: 'Add the extension to Chrome', text: 'It opens a study panel next to any YouTube video.', action: <Button asChild size="sm"><a href={STORE} target="_blank" rel="noreferrer">Add to Chrome<ArrowUpRight aria-hidden="true" /></a></Button> },
    { id: 'capture', title: 'Capture a lesson', text: 'Take screenshots and timestamped notes while you watch, then export the PDF.' },
    { id: 'upload', title: 'Upload your first PDF here', text: 'Everything you upload stays organised in your library.', action: <Button asChild size="sm" variant="outline"><ProtoLink to="files">Open library</ProtoLink></Button> },
  ];
  return (
    <ol className="divide-y border-y">
      {steps.map((step, index) => {
        const complete = done.includes(step.id);
        return (
          <li key={step.id} className="flex gap-5 py-5">
            <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${complete ? 'bg-success text-success-foreground' : 'border text-muted-foreground'}`}>{complete ? <Check className="size-4" aria-label="Done" /> : index + 1}</span>
            <div className="min-w-0 flex-1">
              <h3 className={`text-[15px] font-medium ${complete ? 'text-muted-foreground line-through decoration-1' : ''}`}>{step.title}</h3>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">{step.text}</p>
              {!complete && step.action && <div className="mt-3">{step.action}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function Dashboard({ state }) {
  const library = useLibrary(state === 'new' ? 'empty' : state);
  const recent = [...library.files].sort((a, b) => new Date(b.created_date) - new Date(a.created_date)).slice(0, 5);
  return (
    <AShell>
      <h1 className="text-[28px] font-semibold tracking-tight">{greeting()}, {user.name.split(' ')[0]}</h1>
      <div className="mt-3 max-w-2xl">
        {state === 'loading' ? <div className="space-y-2.5 pt-1" role="status" aria-label="Loading your allowance"><Shimmer className="h-4 w-full" /><Shimmer className="h-4 w-2/3" /></div>
          : state === 'error' ? <AInlineError onRetry={() => {}}>Your allowance couldn’t load.</AInlineError>
          : <Allowance state={state} />}
      </div>

      {state === 'new' ? (
        <section className="mt-12" aria-labelledby="start">
          <h2 id="start" className="text-lg font-semibold">Three steps to your first study notes</h2>
          <p className="mt-1 text-sm text-muted-foreground">This list goes away once you’ve uploaded a PDF.</p>
          <div className="mt-5"><Onboarding /></div>
        </section>
      ) : (
        <section className="mt-12" aria-labelledby="recent">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="recent" className="text-lg font-semibold">Pick up where you left off</h2>
            <ProtoLink to="files" className="flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline">Library<ArrowRight className="size-4" aria-hidden="true" /></ProtoLink>
          </div>
          {state === 'loading' ? <div role="status" aria-label="Loading recent files" className="divide-y border-y">{[0, 1, 2, 3].map(row => <div key={row} className="flex items-center gap-4 py-4"><Shimmer className="size-9" /><div className="flex-1 space-y-2"><Shimmer className="h-3.5 w-1/2" /><Shimmer className="h-3 w-1/4" /></div></div>)}</div>
            : state === 'error' ? <AInlineError onRetry={() => {}}>Recent files couldn’t load.</AInlineError>
            : <ul className="divide-y border-y">
              {recent.map(file => (
                <li key={file.id}>
                  <a href={file.path} className="group flex items-center gap-4 py-3.5 outline-none focus-visible:bg-muted">
                    <PdfGlyph />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium group-hover:text-primary">{title(file.name)}</span>
                      <span className="block truncate text-[13px] text-muted-foreground">{library.folderName(file.folder_id) || 'No folder'}</span>
                    </span>
                    <span className="shrink-0 text-[13px] text-muted-foreground">{relativeDay(file.created_date)}</span>
                  </a>
                </li>
              ))}
            </ul>}
          {!['loading', 'error'].includes(state) && library.folders.length > 0 && (
            <div className="mt-10">
              <h2 className="text-sm font-semibold text-muted-foreground">Folders</h2>
              <div className="mt-3 flex flex-wrap gap-2">{library.folders.map(folder => <ProtoLink key={folder.id} to="files" className="rounded-full border bg-card px-3.5 py-1.5 text-sm hover:border-primary hover:text-primary">{folder.name} <span className="text-muted-foreground">{folder.items}</span></ProtoLink>)}</div>
            </div>
          )}
        </section>
      )}
    </AShell>
  );
}

export function GetStarted({ state }) {
  const done = state === 'done' ? ['install', 'capture', 'upload'] : state === 'partial' ? ['install', 'capture'] : [];
  return (
    <AShell width="max-w-2xl">
      <p className="text-sm font-medium text-primary">How Clip Insights works</p>
      <h1 className="mt-2 text-[28px] font-semibold leading-tight tracking-tight">Watch, capture, keep.</h1>
      <p className="mt-3 text-[15px] leading-7 text-muted-foreground">The extension works beside the video. This web app keeps the PDFs you export, so you can come back to them from any computer.</p>
      <div className="mt-10"><Onboarding done={done} /></div>
      {state === 'done' && <p role="status" className="mt-6 flex items-center gap-2 text-sm text-success"><Check className="size-4" aria-hidden="true" />You’re set up. Home won’t show these steps any more.</p>}
      <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <a href="https://youtu.be/qP1heQSfVUA" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-primary">Watch the 2-minute walkthrough<ArrowUpRight className="size-3.5" aria-hidden="true" /></a>
        <a href="https://clipinsights.org/contact" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground">Ask for help<ArrowUpRight className="size-3.5" aria-hidden="true" /></a>
      </div>
      <p className="mt-8 border-t pt-6 text-xs leading-5 text-muted-foreground">AI features need sign-in, an internet connection and captions on the video. Notes stay in your browser until you export a PDF.</p>
    </AShell>
  );
}
