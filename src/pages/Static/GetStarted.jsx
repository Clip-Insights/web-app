import { Link } from 'react-router-dom';
import { ArrowUpRight, ArrowRight, ScanLine, FileText, Folder, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';

const storeUrl = 'https://chromewebstore.google.com/detail/clip-insights/ccgechmifoecebnimnccgahnoklklilj';
const steps = [
  { icon: ScanLine, title: 'Keep the useful moments', text: 'Open a YouTube video with Clip Insights. Capture a frame and add a timestamped note beside it.' },
  { icon: FileText, title: 'Make something to return to', text: 'Export your screenshots, notes, and generated insights as a PDF when you’re ready to review.' },
  { icon: Folder, title: 'Give your learning a home', text: 'Upload the PDF to Files. Move it into a folder for your course, project, or next study session.' },
];

export default function GetStarted() {
  return (
    <div className="mx-auto max-w-7xl">

      <h1 className="text-3xl font-semibold tracking-tight text-foreground">Make your next video worth keeping.</h1>
      <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">Capture with the extension. Keep your exported study material here. A few small steps connect the two.</p>

      <section aria-labelledby="extension-heading" className="mt-6 grid items-center gap-8 rounded-xl bg-card p-6 ring-1 ring-foreground/10 lg:grid-cols-2 lg:p-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Start beside the video</p>
          <h2 id="extension-heading" className="mt-4 text-2xl font-semibold leading-tight tracking-tight">Your learning workspace,<br />right where you watch.</h2>
          <p className="mt-4 max-w-md text-sm leading-6 text-muted-foreground">Take notes, capture screenshots, and use AI to explore the available transcript without losing your place.</p>
          <Button asChild className="mt-6 gap-3 font-semibold"><a href={storeUrl} target="_blank" rel="noopener noreferrer">Get the Chrome extension<ArrowUpRight aria-hidden="true" /></a></Button>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">Already installed? Open a YouTube video to begin.</p>
        </div>
        <div className="overflow-hidden rounded-lg bg-foreground">
          <img src="/brand/learning-frame.svg" width="720" height="405" alt="Example lesson frame showing gradient descent" className="w-full" />
          <div className="flex items-start gap-3 border-t border-white/10 px-5 py-4 text-sm text-white"><span className="text-xs tabular-nums text-white/70">02:14</span><p className="leading-6">The gradient gives the direction.<br /><span className="text-white/70">My note: revisit how the learning rate changes each step.</span></p></div>
        </div>
      </section>

      <section aria-labelledby="workflow-heading" className="mt-10">
        <h2 id="workflow-heading" className="text-lg font-semibold text-foreground">From watching to keeping</h2>
        <ol className="mt-5 divide-y divide-border">
          {steps.map(({ icon: Icon, title, text }, index) => <li key={title} className="flex gap-4 py-5 sm:gap-6"><span className="pt-1 text-xs tabular-nums text-muted-foreground">0{index + 1}</span><Icon size={20} className="mt-0.5 hidden shrink-0 text-muted-foreground sm:block" aria-hidden="true" /><div><h3 className="text-sm font-semibold text-foreground">{title}</h3><p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{text}</p></div></li>)}
        </ol>
      </section>

      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border pt-6">
        <Button asChild variant="link" className="px-0"><Link to="/files">Open your files<ArrowRight aria-hidden="true" /></Link></Button>
        <Button asChild variant="link" className="px-0 text-muted-foreground hover:text-foreground hover:no-underline"><a href="https://youtu.be/qP1heQSfVUA" target="_blank" rel="noopener noreferrer"><Play aria-hidden="true" />Watch the walkthrough<ArrowUpRight className="size-3.5" aria-hidden="true" /></a></Button>
      </div>
      <p className="mt-4 max-w-2xl text-xs leading-5 text-muted-foreground">AI features require sign-in, internet access, and an available transcript. Local notes stay in your browser; upload an exported PDF to save it to your account.</p>
    </div>
  );
}
