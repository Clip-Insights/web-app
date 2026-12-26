import { Skeleton } from './Skeletons';
import BrandMark from '@/components/Brand/BrandMark';

export default function SessionLoading() {
  return (
    <div
      role="status"
      aria-label="Opening your workspace"
      className="flex min-h-screen flex-col bg-background p-6 text-foreground sm:p-8"
    >
      <BrandMark label="Clip Insights" />
      <div className="m-auto w-full max-w-sm space-y-5">
        <p className="text-sm text-muted-foreground">Opening your workspace…</p>
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
    </div>
  );
}
