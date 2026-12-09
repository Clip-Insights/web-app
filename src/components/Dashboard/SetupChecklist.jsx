import PropTypes from 'prop-types';
import { Link } from 'react-router';
import { ArrowUpRight, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

const STORE_URL = 'https://chromewebstore.google.com/detail/clip-insights/ccgechmifoecebnimnccgahnoklklilj';

/**
 * First steps for a new account. Only the library steps can be checked from here;
 * the extension can't be detected, so its step is a link, never a tick.
 */
export default function SetupChecklist({ fileCount, folderCount, onUpload }) {
  const steps = [
    { key: 'extension', done: false, title: 'Add the extension to Chrome', text: 'Capture frames and timestamped notes while a video plays.', action: <a href={STORE_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">Open the Chrome Web Store<ArrowUpRight className="size-3.5" aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span></a> },
    { key: 'pdf', done: fileCount > 0, title: 'Save your first PDF here', text: 'Export from the extension, then upload the PDF.', action: <button type="button" onClick={onUpload} className="font-medium text-primary hover:underline">Upload a PDF</button> },
    { key: 'folder', done: folderCount > 0, title: 'Make a folder for a course or topic', text: 'Keep each subject’s PDFs together.', action: <Link to="/folders" className="font-medium text-primary hover:underline">Go to folders</Link> },
  ];
  const done = steps.filter(step => step.done).length;
  return (
    <section aria-labelledby="setup-title" className="max-w-2xl">
      <h2 id="setup-title" className="mb-2 text-sm font-semibold">Get set up <span className="font-normal text-muted-foreground">· {done} of {steps.length} done</span></h2>
      <ol className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
        {steps.map((step, index) => (
          <li key={step.key} className="flex gap-3 border-b px-4 py-3.5 last:border-0">
            <span aria-hidden="true" className={cn('mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border text-[11px] tabular-nums', step.done ? 'border-primary bg-primary text-primary-foreground' : 'text-muted-foreground')}>
              {step.done ? <Check className="size-3" /> : index + 1}
            </span>
            <div className="min-w-0 text-sm">
              <p className={cn('font-medium', step.done && 'text-muted-foreground line-through')}>{step.title}{step.done && <span className="sr-only"> (done)</span>}</p>
              {!step.done && <><p className="mt-0.5 text-xs text-muted-foreground">{step.text}</p><p className="mt-1.5 text-xs">{step.action}</p></>}
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-xs text-muted-foreground">More detail on <Link to="/get-started" className="underline underline-offset-2 hover:text-foreground">the Get started page</Link>.</p>
    </section>
  );
}

SetupChecklist.propTypes = { fileCount: PropTypes.number.isRequired, folderCount: PropTypes.number.isRequired, onUpload: PropTypes.func.isRequired };
