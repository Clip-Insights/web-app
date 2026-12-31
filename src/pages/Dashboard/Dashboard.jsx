import { useRef, useState } from 'react';
import Ink from '../../components/Brand/Ink';
import { Plane } from '../../components/Brand/Sketches';
import { Spinner } from '@/components/ui/spinner';
import { Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Skeleton } from '../../components/Loading/Skeletons';
import { useAccountProfile } from '../../context/useAccountProfile';
import { useAccountUsage } from '../../context/useAccountUsage';
import useLibrary from '../../hooks/useLibrary';
import useAsyncResource from '../../hooks/useAsyncResource';
import { fetchPlans } from '../../services/planService';
import UsageStrip from '../../components/Dashboard/UsageStrip';
import RecentlySaved from '../../components/Dashboard/RecentlySaved';
import StorageByFolder from '../../components/Dashboard/StorageByFolder';
import SetupChecklist from '../../components/Dashboard/SetupChecklist';
import ResourceError from '../../components/Feedback/ResourceError';
import { Button } from '@/components/ui/button';

const greetingForNow = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
};

const Dashboard = () => {
  const account = useAccountUsage();
  const library = useLibrary();
  const profile = useAccountProfile();
  const plans = useAsyncResource(fetchPlans);
  const uploadInput = useRef(null);
  const [uploading, setUploading] = useState(false);
  const name = profile.name;
  const noFiles = library.status === 'ready' && library.files.length === 0;
  const emptyLibrary = noFiles && library.folders?.length === 0 && !library.foldersError;
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  const upload = async (file) => {
    if (!file) return;
    setUploading(true);
    const problem = await library.upload(file);
    setUploading(false);
    if (problem) toast.error(problem);
  };

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="relative min-w-0 max-sm:max-w-[calc(100%-4rem)] lg:max-w-[calc(100%-17rem)]">
          <h1 className="text-2xl font-semibold tracking-[-.045em] wrap-anywhere sm:text-3xl lg:text-4xl">
            {greetingForNow()}
            {profile.status === 'loading' ? (
              <span className="ml-2 inline-block align-middle" role="status" aria-label="Loading your name">
                <Skeleton className="h-7 w-24" />
              </span>
            ) : name ? (
              <>
                , <Ink>{name.split(' ')[0]}</Ink>
              </>
            ) : null}
          </h1>
          <Plane className="absolute top-0 left-full ml-2 w-14 sm:hidden lg:ml-4 lg:block lg:w-20" />
          <p className="mt-2 text-sm text-muted-foreground">{today}</p>
          {profile.status === 'error' && (
            <Button variant="link" onClick={profile.retry} className="mt-2 px-0 text-muted-foreground underline">
              Your profile couldn’t load. Try again
            </Button>
          )}
        </div>
        <input
          ref={uploadInput}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(event) => {
            upload(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
        {!emptyLibrary && (
          <Button
            className="[@media(pointer:coarse)]:min-h-11"
            onClick={() => uploadInput.current?.click()}
            aria-busy={uploading}
            disabled={uploading || library.status !== 'ready'}
          >
            {uploading ? <Spinner aria-hidden="true" /> : <Upload aria-hidden="true" />}
            {uploading ? 'Uploading…' : 'Upload PDF'}
          </Button>
        )}
      </div>

      {noFiles ? (
        <SetupChecklist uploading={uploading} onUpload={() => uploadInput.current?.click()} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start lg:gap-8 xl:grid-cols-[minmax(0,1fr)_300px] xl:gap-10">
          <div className="min-w-0">
            {library.status === 'error' ? (
              <ResourceError title="Your files couldn’t load" onRetry={library.retry} />
            ) : (
              <RecentlySaved library={library} />
            )}
          </div>
          <div className="min-w-0 divide-y divide-border overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
            <UsageStrip account={account} plans={plans.data} embedded />
            {library.status !== 'error' && <StorageByFolder library={library} embedded />}
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
