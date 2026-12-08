/* eslint-disable react/prop-types -- throwaway prototype code, removed once a direction is chosen */
import { ArrowRight, ArrowUpRight, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CShell, CError, Cover, Notebook } from './shell';
import { ProtoLink, Shimmer, greeting, useLibrary, useProto } from '../shared';
import { NOW, storageFor, usageFor, user } from '../fixtures';
import { formatResetTime } from '../../services/planService';

function Ring({ label, used, limit, unit = '', note }) {
  const fraction = limit ? Math.min(1, used / limit) : 0;
  const color = fraction >= 1 ? 'var(--destructive)' : fraction >= 0.8 ? 'var(--warning)' : 'var(--primary)';
  const circumference = 2 * Math.PI * 22;
  return (
    <div className="flex items-center gap-3">
      <svg width="56" height="56" viewBox="0 0 56 56" role="img" aria-label={`${label}: ${used}${unit} of ${limit}${unit} used`}>
        <circle cx="28" cy="28" r="22" fill="none" stroke="var(--muted)" strokeWidth="5" />
        <circle cx="28" cy="28" r="22" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - fraction)} transform="rotate(-90 28 28)" />
      </svg>
      <div><p className="text-sm font-medium">{label}</p><p className="text-[13px] tabular-nums text-muted-foreground">{note || `${Math.max(0, limit - used)}${unit} left of ${limit}${unit}`}</p></div>
    </div>
  );
}

const STEPS = [
  { n: '1', heading: 'Add the study panel', text: 'Install the Chrome extension. It opens beside any YouTube video.', cta: <Button asChild size="sm" variant="outline"><a href="https://chromewebstore.google.com/detail/clip-insights/ccgechmifoecebnimnccgahnoklklilj" target="_blank" rel="noreferrer">Add to Chrome<ArrowUpRight aria-hidden="true" /></a></Button> },
  { n: '2', heading: 'Capture a lesson', text: 'Screenshots, timestamped notes, a summary and key points, exported as one PDF.' },
  { n: '3', heading: 'Put it on your shelf', text: 'Upload the PDF here and file it in a notebook for the course.', cta: <Button asChild size="sm"><ProtoLink to="files">Upload a PDF</ProtoLink></Button> },
];

export function Journey({ done = [] }) {
  return (
    <ol className="grid gap-4 md:grid-cols-3">
      {STEPS.map((step, index) => {
        const complete = index < done;
        return (
          <li key={step.n} className={`relative flex flex-col rounded-xl p-6 ring-1 ${complete ? 'bg-card/60 ring-foreground/5' : 'bg-card ring-foreground/10 shadow-[0_10px_30px_-18px_rgb(0_0_0/0.3)]'}`}>
            <span className={`font-display text-5xl leading-none ${complete ? 'text-success' : 'text-primary'}`}>{complete ? <Check className="size-10" strokeWidth={1.5} aria-label="Done" /> : step.n}</span>
            <h3 className={`mt-5 font-display text-xl ${complete ? 'text-muted-foreground' : ''}`}>{step.heading}</h3>
            <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">{step.text}</p>
            {!complete && step.cta && <div className="mt-5">{step.cta}</div>}
          </li>
        );
      })}
    </ol>
  );
}

export function Dashboard({ state }) {
  const { go } = useProto();
  const library = useLibrary(state === 'new' ? 'empty' : state);
  const usage = usageFor(state);
  const storage = storageFor(state);
  const recent = [...library.files].sort((a, b) => new Date(b.created_date) - new Date(a.created_date)).slice(0, 4);
  const folderOf = (file) => library.folders.find(folder => folder.id === file.folder_id);
  const loading = state === 'loading';
  return (
    <CShell>
      <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
        <div>
          <p className="text-sm text-muted-foreground">{NOW.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
          <h1 className="mt-2 font-display text-4xl font-medium leading-tight tracking-tight sm:text-5xl">{greeting()}, {user.name.split(' ')[0]}.</h1>
          <p className="mt-3 max-w-lg text-[15px] leading-7 text-muted-foreground">{state === 'new' ? 'Your shelf is empty for now. Here’s how the first PDF gets here.' : 'Here’s what you were studying, and what you have left for today.'}</p>
        </div>
        {state !== 'new' && (state === 'error' ? <CError>Today’s allowance couldn’t load.</CError> : (
          <div className="flex flex-wrap gap-x-8 gap-y-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
            {loading ? [0, 1, 2].map(index => <div key={index} className="flex items-center gap-3"><Shimmer className="size-14 rounded-full" /><Shimmer className="h-8 w-24" /></div>) : <>
              <Ring label="Summaries" used={usage.summary.used} limit={usage.summary.limit} note={usage.summary.used >= usage.summary.limit ? `Back ${formatResetTime(usage.summary.resets_at, NOW.getTime())}` : null} />
              <Ring label="Chat" used={usage.chat.used} limit={usage.chat.limit} note={usage.chat.used >= usage.chat.limit ? `Back ${formatResetTime(usage.chat.resets_at, NOW.getTime())}` : null} />
              <Ring label="Storage" used={storage.usedMb} limit={storage.totalMb} note={`${(storage.totalMb - storage.usedMb).toFixed(0)} MB free`} />
            </>}
          </div>
        ))}
      </div>
      {state === 'limit' && <div className="ink-surface mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[var(--ink)] p-6 text-[var(--ink-text)]"><div><p className="font-display text-2xl">You’ve studied hard today.</p><p className="mt-1 text-sm text-[var(--ink-muted)]">AI help comes back in a few hours. Pro gives you 25 summaries and 100 chats a day, and 1 GB for PDFs.</p></div><Button onClick={() => go('pricing')} className="bg-[var(--ink-text)] text-[var(--ink)] hover:bg-white">See Pro<ArrowRight aria-hidden="true" /></Button></div>}

      {state === 'new' ? <div className="mt-12"><Journey done={0} /></div> : (<>
        <section className="mt-14" aria-labelledby="continue">
          <div className="mb-5 flex items-baseline justify-between"><h2 id="continue" className="font-display text-2xl">Continue studying</h2><ProtoLink to="files" className="flex items-center gap-1 text-sm font-medium text-primary">Whole shelf<ArrowRight className="size-4" aria-hidden="true" /></ProtoLink></div>
          {state === 'error' ? <CError>Your recent PDFs couldn’t load.</CError> : <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
            {loading ? [0, 1, 2, 3].map(index => <Shimmer key={index} className="aspect-[3/4] rounded-md" />) : recent.map(file => <Cover key={file.id} file={file} folder={folderOf(file)} compact />)}
          </div>}
        </section>
        {!loading && state !== 'error' && <section className="mt-14" aria-labelledby="books">
          <div className="mb-5 flex items-baseline justify-between"><h2 id="books" className="font-display text-2xl">Notebooks</h2><ProtoLink to="folders" className="text-sm font-medium text-primary">Manage</ProtoLink></div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{library.folders.slice(0, 3).map(folder => <Notebook key={folder.id} folder={folder} onOpen={() => go('files')} />)}</div>
        </section>}
      </>)}
    </CShell>
  );
}

export function GetStarted({ state }) {
  const done = state === 'done' ? 3 : state === 'partial' ? 2 : 0;
  return (
    <CShell>
      <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">How it works · {done} of 3 done</p>
          <h1 className="mt-2 font-display text-4xl font-medium leading-[1.1] tracking-tight sm:text-5xl">From a video you watched to notes you keep.</h1>
          <p className="mt-4 max-w-md text-[15px] leading-7 text-muted-foreground">The extension sits beside the YouTube player. Everything you export lands here, on your shelf.</p>
          <a href="https://youtu.be/qP1heQSfVUA" target="_blank" rel="noreferrer" className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-primary">Watch the walkthrough<ArrowUpRight className="size-4" aria-hidden="true" /></a>
        </div>
        <figure className="overflow-hidden rounded-xl bg-[#1c1f2b] shadow-xl">
          <img src="/brand/learning-frame.svg" width="720" height="405" alt="A lesson frame showing gradient descent, as captured by the extension" className="block w-full" />
          <figcaption className="flex gap-3 px-5 py-4 text-sm text-[#f3f1ea]"><span className="tabular-nums text-[#a9acb8]">02:14</span>The gradient gives the direction; the learning rate sets the step.</figcaption>
        </figure>
      </div>
      <div className="mt-14"><Journey done={done} /></div>
      <p className="mt-8 text-xs leading-5 text-muted-foreground">AI features need sign-in, an internet connection and captions on the video. Notes stay in your browser for five days unless you export them.</p>
    </CShell>
  );
}
