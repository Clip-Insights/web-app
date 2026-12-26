import PropTypes from 'prop-types';
import { ScanLine } from 'lucide-react';
import { CapturedNote, SaturnSlide } from '../Brand/Lesson';
import { Bulb, Stars } from '../Brand/Sketches';
import Ink from '../Brand/Ink';

export default function LearningPreview({ headline }) {
  return (
    <aside
      aria-label="From a video lesson to saved study notes"
      className="lesson-backdrop relative hidden overflow-hidden border-l px-12 py-12 lg:flex lg:flex-col xl:px-16"
    >
      <div className="relative mx-auto my-auto w-full max-w-[640px] 2xl:max-w-[760px]">
        <div className="relative">
          <p className="max-w-[88%] text-4xl leading-[1.08] font-semibold tracking-[-.05em] text-balance xl:text-5xl">
            {headline ?? (
              <>
                Good ideas deserve a <Ink>place to stay.</Ink>
              </>
            )}
          </p>
          <Bulb className="idea absolute top-0 -right-2 w-[13%]" />
        </div>
        <figure className="relative mt-12">
          <div className="overflow-hidden rounded-2xl bg-card p-2 pt-0 shadow-lg ring-1 ring-foreground/10">
            <div className="flex items-center gap-2 px-2 py-3 text-xs text-muted-foreground">
              <ScanLine size={15} aria-hidden="true" />A moment from your lesson
            </div>
            <div className="overflow-hidden rounded-lg">
              <SaturnSlide />
            </div>
          </div>
          <div className="relative -mt-12 mr-[-1.5rem] ml-12 -rotate-2 xl:ml-20">
            <CapturedNote />
            <Stars className="twinkle absolute top-1/2 -left-13 w-10" />
          </div>
          <figcaption className="sr-only">An example of a note kept beside a captured frame.</figcaption>
        </figure>
      </div>
      <p className="relative mx-auto w-full max-w-[640px] pt-10 text-xs text-muted-foreground 2xl:max-w-[760px]">
        Capture beside the video · keep it as a PDF · find it here.
      </p>
    </aside>
  );
}

LearningPreview.propTypes = { headline: PropTypes.node };
