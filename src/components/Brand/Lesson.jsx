import { Camera } from 'lucide-react';

export function SaturnSlide() {
  return (
    <div className="saturn-slide relative aspect-video overflow-hidden bg-foreground text-primary-foreground dark:bg-background dark:text-foreground">
      <img
        src="/brand/saturn.webp"
        srcSet="/brand/saturn-840.webp 840w, /brand/saturn.webp 1672w"
        sizes="(min-width: 1024px) 760px, 100vw"
        alt=""
        width="1672"
        height="941"
        className="size-full object-cover"
      />
      <div className="absolute top-[30%] left-[7%] leading-none">
        <span className="block text-[1.8cqw] font-semibold tracking-[.24em] uppercase">The Solar System</span>
        <strong className="mt-[1.9cqw] mb-[.9cqw] -ml-[.04em] block text-[11cqw] font-semibold tracking-[-.055em]">
          Saturn
        </strong>
        <span className="block w-fit -rotate-4 font-hand text-[4.85cqw] font-semibold text-(--starlight)">
          The ringed planet
        </span>
      </div>
    </div>
  );
}

export function CapturedNote() {
  return (
    <div className="captured-note rounded-xl bg-card px-5 py-4 text-card-foreground shadow-xl ring-1 ring-foreground/10 xl:px-6">
      <div className="flex items-center gap-2 text-xs font-semibold text-primary">
        <Camera size={16} aria-hidden="true" />
        00:31 · My note
      </div>
      <p className="mt-2 font-hand text-2xl leading-tight font-semibold xl:text-[1.7rem]">
        Saturn’s rings are made of <mark className="highlight">ice and rock.</mark>
      </p>
    </div>
  );
}
