import PropTypes from 'prop-types';
import ExtensionCta from '../../components/Auth/ExtensionCta';
import { Link } from 'react-router';
import { ArrowRight, ArrowUpRight, Check, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Ink from '../../components/Brand/Ink';
import { SaturnSlide, CapturedNote } from '../../components/Brand/Lesson';
import { Skeleton } from '../../components/Loading/Skeletons';
import { useAuth } from '../../context/useAuth';
import useLibrary from '../../hooks/useLibrary';
import { cn } from '@/lib/utils';
import { GUIDE_URL } from '@/lib/onboarding';

const WALKTHROUGH_URL = 'https://youtu.be/qP1heQSfVUA';

function stepsFor({ signedIn, fileCount }) {
  const done = fileCount > 0;
  return [
    {
      key: 'extension',
      title: 'Install the extension',
      done,
      text: 'It adds a study panel beside the YouTube player, on a computer with Chrome.',
      action: <ExtensionCta campaign="get-started-step" label="Get the extension" size="sm" explain={false} />,
    },
    {
      key: 'export',
      title: 'Capture and export a PDF while you watch',
      done,
      text: 'Capture frames and write timestamped notes as the video plays. Then export them as a PDF from the study panel.',
      action: (
        <Button asChild size="sm" variant="outline">
          <a href={GUIDE_URL} target="_blank" rel="noopener noreferrer">
            How to export a PDF
            <ArrowUpRight aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </Button>
      ),
    },
    {
      key: 'upload',
      title: 'Upload the PDF here to keep it',
      done,
      keepAction: true,
      text: 'Nothing syncs by itself. Upload the exported PDF to your library and it stays in your account.',
      action: (
        <Button asChild size="sm">
          <Link to={signedIn ? '/files' : '/signup'}>
            {signedIn ? 'Open your library' : 'Create a free account'}
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      ),
    },
  ];
}

function Journey({ steps, loading }) {
  return (
    <ol className="grid gap-4 md:grid-cols-3">
      {steps.map((step, index) => (
        <li
          key={step.key}
          className={cn(
            'flex flex-col rounded-xl p-6 ring-1',
            step.done
              ? 'bg-card/60 ring-foreground/5'
              : 'bg-card ring-foreground/10 shadow-[0_10px_30px_-18px_rgb(0_0_0/0.3)]'
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              'flex size-10 items-center justify-center text-4xl font-semibold leading-none tabular-nums',
              step.done ? 'text-success' : 'text-primary'
            )}
          >
            {loading ? (
              <Skeleton className="size-8 rounded-full" />
            ) : step.done ? (
              <Check className="size-9" strokeWidth={1.75} />
            ) : (
              index + 1
            )}
          </span>
          <h3 className={cn('mt-5 text-lg font-semibold tracking-tight', step.done && 'text-muted-foreground')}>
            <span className="sr-only">Step {index + 1}: </span>
            {step.title}
            {step.done && <span className="sr-only"> (done)</span>}
          </h3>
          <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">{step.text}</p>
          {!loading && (!step.done || step.keepAction) && <div className="mt-5">{step.action}</div>}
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
  const steps = stepsFor({ signedIn, fileCount: signedIn ? library.files.length : 0 });
  const done = steps.filter((step) => step.done).length;
  const progressKnown = signedIn && library.status === 'ready';

  return (
    <div className="mx-auto max-w-6xl">
      <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            How it works
            {progressKnown && <> · {done === steps.length ? 'all done' : `${done} of ${steps.length} done`}</>}
          </p>
          <h1 className="mt-2 text-4xl font-semibold leading-[1.1] tracking-tight text-balance sm:text-5xl">
            From a video you watched to <Ink>notes you keep.</Ink>
          </h1>
          <p className="mt-4 max-w-md text-[15px] leading-7 text-muted-foreground">
            Take notes beside the YouTube player, export them as a PDF, then upload the PDF here.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            {!(progressKnown && steps[0].done) && (
              <ExtensionCta campaign="get-started" label="Get the Chrome extension" variant="default" />
            )}
            <a
              href={WALKTHROUGH_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <Play className="size-4" aria-hidden="true" />
              Watch the walkthrough
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </div>
        </div>
        <figure className="overflow-hidden rounded-xl bg-card shadow-xl ring-1 ring-foreground/10">
          <SaturnSlide />
          <figcaption>
            <CapturedNote />
          </figcaption>
        </figure>
      </div>

      <section aria-labelledby="steps-heading" className="mt-14">
        <h2 id="steps-heading" className="sr-only">
          Three steps
        </h2>
        <Journey steps={steps} loading={loading} />
      </section>

      <p className="mt-8 max-w-3xl text-xs leading-5 text-muted-foreground">
        Notes in the extension stay in your browser for five days. Export a PDF to keep them. AI features need sign-in,
        an internet connection and captions on the video.
      </p>
    </div>
  );
}
