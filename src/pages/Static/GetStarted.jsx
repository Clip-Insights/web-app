import PropTypes from 'prop-types';
import { Link } from 'react-router';
import { ArrowRight, ArrowUpRight, Check, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '../../components/Loading/Skeletons';
import { useAuth } from '../../context/useAuth';
import useLibrary from '../../hooks/useLibrary';
import { cn } from '@/lib/utils';

const STORE_URL = 'https://chromewebstore.google.com/detail/clip-insights/ccgechmifoecebnimnccgahnoklklilj';
const WALKTHROUGH_URL = 'https://youtu.be/qP1heQSfVUA';

const external = (href, label) => (
  <Button asChild size="sm" variant="outline">
    <a href={href} target="_blank" rel="noopener noreferrer">{label}<ArrowUpRight aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span></a>
  </Button>
);
const internal = (to, label) => <Button asChild size="sm" variant="outline"><Link to={to}>{label}<ArrowRight aria-hidden="true" /></Link></Button>;

/**
 * The three steps, ticked from the real library. The extension can't be seen
 * from here, but every PDF comes from it, so a saved PDF also ticks step 1.
 */
function stepsFor({ signedIn, fileCount, folderCount }) {
  return [
    {
      title: 'Add the extension to Chrome',
      text: 'It sits beside the YouTube player. Capture a frame and write a timestamped note without pausing your train of thought.',
      done: fileCount > 0,
      action: external(STORE_URL, 'Get the extension'),
    },
    {
      title: 'Save your first PDF here',
      text: 'Export your frames, notes and AI insights as a PDF from the extension, then keep it in your library.',
      done: fileCount > 0,
      action: signedIn ? internal('/files', 'Open your files') : internal('/signup', 'Create a free account'),
    },
    {
      title: 'Give each course a folder',
      text: 'Keep a subject’s PDFs together, so the next study session starts where the last one ended.',
      done: folderCount > 0,
      action: signedIn ? internal('/files', 'Make a folder') : null,
    },
  ];
}

function Journey({ steps, loading }) {
  return (
    <ol className="grid gap-4 md:grid-cols-3">
      {steps.map((step, index) => (
        <li key={step.title} className={cn('flex flex-col rounded-xl p-6 ring-1', step.done ? 'bg-card/60 ring-foreground/5' : 'bg-card ring-foreground/10 shadow-[0_10px_30px_-18px_rgb(0_0_0/0.3)]')}>
          <span aria-hidden="true" className={cn('flex size-10 items-center justify-center text-4xl font-semibold leading-none tabular-nums', step.done ? 'text-success' : 'text-primary')}>
            {loading ? <Skeleton className="size-8 rounded-full" /> : step.done ? <Check className="size-9" strokeWidth={1.75} /> : index + 1}
          </span>
          <h3 className={cn('mt-5 text-lg font-semibold tracking-tight', step.done && 'text-muted-foreground')}>
            <span className="sr-only">Step {index + 1}: </span>{step.title}{step.done && <span className="sr-only"> (done)</span>}
          </h3>
          <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">{step.text}</p>
          {!loading && !step.done && step.action && <div className="mt-5">{step.action}</div>}
        </li>
      ))}
    </ol>
  );
}
Journey.propTypes = { steps: PropTypes.arrayOf(PropTypes.object).isRequired, loading: PropTypes.bool };

export default function GetStarted() {
  const { isAuthenticated } = useAuth();
  const library = useLibrary();
  const signedIn = Boolean(isAuthenticated && library);
  const loading = signedIn && library.status === 'loading';
  const steps = stepsFor({ signedIn, fileCount: signedIn ? library.files.length : 0, folderCount: signedIn ? library.folders.length : 0 });
  const done = steps.filter(step => step.done).length;
  const progressKnown = signedIn && library.status === 'ready';

  return (
    <div className="mx-auto max-w-6xl">
      <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            How it works{progressKnown && <> · {done === steps.length ? 'all done' : `${done} of ${steps.length} done`}</>}
          </p>
          <h1 className="mt-2 text-4xl font-semibold leading-[1.1] tracking-tight text-balance sm:text-5xl">From a video you watched to notes you keep.</h1>
          <p className="mt-4 max-w-md text-[15px] leading-7 text-muted-foreground">The extension sits beside the YouTube player. Everything you export lands here, in your library.</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            {!(progressKnown && steps[0].done) && (
              <Button asChild><a href={STORE_URL} target="_blank" rel="noopener noreferrer">Get the Chrome extension<ArrowUpRight aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span></a></Button>
            )}
            <a href={WALKTHROUGH_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
              <Play className="size-4" aria-hidden="true" />Watch the walkthrough<ArrowUpRight className="size-3.5" aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span>
            </a>
          </div>
        </div>
        <figure className="overflow-hidden rounded-xl bg-foreground shadow-xl">
          <img src="/brand/learning-frame.svg" width="720" height="405" alt="A lesson frame showing gradient descent, as captured by the extension" className="block w-full" />
          <figcaption className="flex gap-3 px-5 py-4 text-sm text-background"><span className="tabular-nums text-background/70">02:14</span>The gradient gives the direction; the learning rate sets the step.</figcaption>
        </figure>
      </div>

      <section aria-labelledby="steps-heading" className="mt-14">
        <h2 id="steps-heading" className="sr-only">Three steps</h2>
        <Journey steps={steps} loading={loading} />
      </section>

      <p className="mt-8 max-w-3xl text-xs leading-5 text-muted-foreground">AI features need sign-in, an internet connection and captions on the video. Notes stay in your browser until you export them as a PDF and save it here.</p>
    </div>
  );
}
