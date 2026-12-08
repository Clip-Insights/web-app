/* eslint-disable react/prop-types -- throwaway prototype code, removed once a direction is chosen */
import { ArrowUpRight, Check, Circle } from 'lucide-react';
import { BShell } from './shell';
import { Meter, ProtoLink } from '../shared';

const STEPS = [
  { id: 'install', label: 'Install the Chrome extension', href: 'https://chromewebstore.google.com/detail/clip-insights/ccgechmifoecebnimnccgahnoklklilj' },
  { id: 'capture', label: 'Export a PDF from a video' },
  { id: 'upload', label: 'Upload it to your library', to: 'files' },
];

export function Checklist({ done = [] }) {
  return (
    <ol className="divide-y rounded-lg border bg-card">
      {STEPS.map(step => {
        const complete = done.includes(step.id);
        return (
          <li key={step.id} className="flex h-11 items-center gap-3 px-3.5">
            {complete ? <Check className="size-4 text-success" aria-label="Done" /> : <Circle className="size-4 text-muted-foreground" aria-label="To do" />}
            <span className={`flex-1 text-[13px] ${complete ? 'text-muted-foreground line-through' : ''}`}>{step.label}</span>
            {!complete && step.href && <a href={step.href} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[12px] font-medium text-primary">Chrome Web Store<ArrowUpRight className="size-3" /></a>}
            {!complete && step.to && <ProtoLink to={step.to} className="text-[12px] font-medium text-primary">Open library</ProtoLink>}
          </li>
        );
      })}
    </ol>
  );
}

export function GetStarted({ state }) {
  const done = state === 'done' ? ['install', 'capture', 'upload'] : state === 'partial' ? ['install', 'capture'] : [];
  return (
    <BShell crumbs={['Setup']}>
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <div className="flex items-baseline justify-between"><h1 className="text-lg font-semibold">Set up Clip Insights</h1><span className="text-[13px] tabular-nums text-muted-foreground">{done.length} of 3 done</span></div>
        <Meter className="mt-3" value={done.length} max={3} tone="bg-success" />
        <div className="mt-5"><Checklist done={done} /></div>
        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          {[['In the extension', 'Screenshots, timestamped notes, summaries, key points and chat beside the YouTube player.'], ['In this web app', 'The PDFs you export: search, folders, storage and your plan.'], ['Not synced yet', 'Notes stay in your browser for five days. Export a PDF to keep a session.']].map(([heading, text]) => <div key={heading} className="rounded-lg border bg-card p-3.5"><h2 className="text-[13px] font-semibold">{heading}</h2><p className="mt-1 text-[12px] leading-5 text-muted-foreground">{text}</p></div>)}
        </div>
        <a href="https://youtu.be/qP1heQSfVUA" target="_blank" rel="noreferrer" className="mt-6 inline-flex items-center gap-1 text-[13px] font-medium text-primary">Watch the walkthrough<ArrowUpRight className="size-3.5" aria-hidden="true" /></a>
      </div>
    </BShell>
  );
}
