import PropTypes from 'prop-types';
import { FileText, ScanLine } from 'lucide-react';

// The ink panel beside the auth forms. Its colours are the app's own ink and paper
// tokens swapped: foreground as the surface, background as the text.
export default function LearningPreview({ headline = 'Good ideas deserve a place to stay.' }) {
  return (
    <aside aria-label="From a video lesson to saved study notes" className="relative hidden overflow-hidden bg-foreground px-12 py-12 text-background lg:flex lg:flex-col xl:px-16">
      <div className="mx-auto my-auto w-full max-w-[640px] 2xl:max-w-[760px]">
      <p className="max-w-xl text-4xl font-semibold leading-[1.08] tracking-tight text-balance xl:text-5xl">{headline}</p>
      <figure className="mt-12">
        <div className="overflow-hidden rounded-xl ring-1 ring-background/15">
          <div className="flex items-center gap-2 bg-background/5 px-4 py-2.5 text-xs text-background/80"><ScanLine size={14} aria-hidden="true" />A moment from your lesson</div>
          <img src="/brand/learning-frame.svg" width="720" height="405" alt="A gradient descent curve with steps toward its minimum" className="block w-full" />
        </div>
        <div className="relative -mt-12 ml-12 mr-[-1.5rem] rounded-xl bg-card p-5 text-card-foreground shadow-2xl xl:ml-20 xl:p-6">
          <div className="flex items-center justify-between text-xs text-muted-foreground"><span className="font-semibold text-primary">02:14 · My note</span><FileText size={14} aria-hidden="true" /></div>
          <p className="mt-2 text-[17px] font-medium leading-snug tracking-tight xl:text-lg">The gradient gives the direction; the learning rate decides how far.</p>
        </div>
        <figcaption className="sr-only">An example of a note kept beside a captured frame.</figcaption>
      </figure>
      </div>
      <p className="mx-auto w-full max-w-[640px] pt-10 text-xs 2xl:max-w-[760px] text-background/70">Capture beside the video · keep it as a PDF · find it here.</p>
    </aside>
  );
}

LearningPreview.propTypes = { headline: PropTypes.string };
