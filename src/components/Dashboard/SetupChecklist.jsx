import { useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router';
import { ArrowUpRight, Upload } from 'lucide-react';
import { Bulb } from '../Brand/Sketches';
import ExtensionCta from '../Auth/ExtensionCta';
import { Spinner } from '@/components/ui/spinner';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { GUIDE_URL } from '@/lib/onboarding';

const quiet =
  'inline-flex min-h-11 items-center rounded-sm text-sm font-medium text-muted-foreground outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50';

export default function SetupChecklist({ onUpload, uploading = false }) {
  const [current, setCurrent] = useState(0);
  const steps = [
    {
      title: 'Install the extension',
      text: 'It adds a study panel beside the YouTube player, on a computer with Chrome.',
      action: (
        <div className="flex flex-col items-start gap-x-5 gap-y-1 sm:[@media(hover:hover),(pointer:fine)]:flex-row sm:[@media(hover:hover),(pointer:fine)]:items-center">
          <ExtensionCta campaign="dashboard-checklist" label="Get the extension" variant="default" />
          <button type="button" onClick={() => setCurrent(1)} className={quiet}>
            I already have it
          </button>
        </div>
      ),
    },
    {
      title: 'Export a PDF from a video',
      text: 'Capture frames and write timestamped notes while the video plays, then export them as a PDF from the study panel. Notes in the extension stay in your browser for only five days.',
      action: (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <Button asChild variant="default">
            <a href={GUIDE_URL} target="_blank" rel="noopener noreferrer">
              How to export a PDF
              <ArrowUpRight aria-hidden="true" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </Button>
          <button type="button" onClick={() => setCurrent(2)} className={quiet}>
            I have a PDF
          </button>
        </div>
      ),
    },
    {
      title: 'Upload the PDF here',
      text: 'Nothing syncs by itself. An uploaded PDF stays in your library until you delete it.',
      action: (
        <Button onClick={onUpload} disabled={uploading} aria-busy={uploading}>
          {uploading ? <Spinner aria-hidden="true" /> : <Upload aria-hidden="true" />}
          {uploading ? 'Uploading…' : 'Upload a PDF'}
        </Button>
      ),
    },
  ];

  return (
    <section aria-labelledby="setup-title" className="max-w-2xl">
      <h2 id="setup-title" className="text-sm font-semibold">
        Keep your first study PDF
        <Bulb className="idea ml-2 inline-block w-7" />
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">Three steps, from a video to notes you can come back to.</p>
      <ol className="mt-4 overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
        {steps.map((step, index) => {
          const open = index === current;
          const number = (
            <span
              aria-hidden="true"
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full border text-xs tabular-nums',
                open ? 'border-primary bg-primary text-primary-foreground' : 'text-muted-foreground'
              )}
            >
              {index + 1}
            </span>
          );
          return (
            <li key={step.title} aria-current={open ? 'step' : undefined} className="border-b last:border-0">
              {open ? (
                <div className="flex gap-3 p-4 sm:p-5">
                  {number}
                  <div className="enter min-w-0">
                    <h3 className="text-sm font-semibold leading-6">{step.title}</h3>
                    <p className="mt-1 max-w-md text-sm leading-6 text-muted-foreground">{step.text}</p>
                    <div className="mt-4">{step.action}</div>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setCurrent(index)}
                  className="flex min-h-12 w-full items-center gap-3 px-4 text-left text-sm text-muted-foreground outline-none hover:bg-muted/40 hover:text-foreground focus-visible:bg-muted/60 focus-visible:shadow-[inset_2px_0_0_var(--primary)] sm:px-5"
                >
                  {number}
                  {step.title}
                </button>
              )}
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-xs text-muted-foreground">
        More detail on{' '}
        <Link
          to="/get-started"
          className="rounded-sm underline underline-offset-2 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          the Get started page
        </Link>
        .
      </p>
    </section>
  );
}

SetupChecklist.propTypes = { onUpload: PropTypes.func.isRequired, uploading: PropTypes.bool };
