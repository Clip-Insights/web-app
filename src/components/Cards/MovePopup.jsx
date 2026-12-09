import PropTypes from 'prop-types';
import { Folder, ArrowRight } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { FolderOptionsSkeleton } from '../Loading/Skeletons';
import LibraryDialog from './LibraryDialog';

export default function MovePopup({ folders, onSelect, onCancel, isLoading = false, foldersLoading = false, foldersError = false, onRetryFolders, error, description = 'Choose a home for this file.' }) {
  let body;
  if (isLoading) body = <p role="status" className="py-6 text-center text-sm text-muted-foreground">Moving your file…</p>;
  else if (foldersLoading) body = <FolderOptionsSkeleton />;
  else if (foldersError) body = (
    <div role="alert" className="grid justify-items-start gap-3 py-2 text-sm text-muted-foreground">
      <p>Folder destinations couldn’t be loaded.</p>
      {onRetryFolders && <Button type="button" variant="outline" onClick={onRetryFolders}>Retry folders</Button>}
    </div>
  );
  else if (!folders.length) body = <p className="py-4 text-sm text-muted-foreground">No folders yet. Create one in Folders, then move your file here.</p>;
  else body = (
    <div className="-mx-2 max-h-64 space-y-1 overflow-y-auto">
      {folders.map(folder => (
        <Button key={folder.id} type="button" variant="ghost" onClick={() => onSelect(folder.id)} className="h-12 w-full justify-start gap-3 px-3 font-normal">
          <Folder className="size-5 text-primary" aria-hidden="true" />
          <span className="truncate">{folder.name}</span>
          <ArrowRight className="ml-auto text-muted-foreground" aria-hidden="true" />
        </Button>
      ))}
    </div>
  );
  return <LibraryDialog title="Move to folder" description={description} onClose={onCancel} busy={isLoading}>
    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
    {body}
    <Button type="button" variant="outline" disabled={isLoading} onClick={onCancel} className="w-full">Cancel</Button>
  </LibraryDialog>;
}
MovePopup.propTypes = { foldersLoading: PropTypes.bool, foldersError: PropTypes.bool, onRetryFolders: PropTypes.func, folders: PropTypes.arrayOf(PropTypes.shape({ id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), name: PropTypes.string })).isRequired, onSelect: PropTypes.func.isRequired, onCancel: PropTypes.func.isRequired, isLoading: PropTypes.bool, error: PropTypes.string, description: PropTypes.string };
