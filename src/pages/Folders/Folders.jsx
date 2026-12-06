import { FolderGridSkeleton } from '../../components/Loading/Skeletons';
import LibraryLoadError from "../../components/Cards/LibraryLoadError";
import { useState, useEffect } from "react";
import { Folder, FolderPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import FolderCard from "../../components/Cards/FolderCard";
import Alert from "../../components/Cards/Alert";
import LibraryDialog from "../../components/Cards/LibraryDialog";
import LibraryToolbar from "../../components/Cards/LibraryToolbar";
import { useAuth } from "../../context/AuthContext";
import { getApiUrl } from "../../services/apiService";
import { useNavigate } from "react-router-dom";

const Folders = () => {
  const { authRequest } = useAuth();
  const [folders, setFolders] = useState([]);
  const [alert, setAlert] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortType, setSortType] = useState("Latest");
  const [showCreateFolderModal, setShowCreateFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchFolders = async () => {
      try {
        setLoading(true); setLoadError(false);
        const response = await authRequest({
          method: "get",
          url: getApiUrl("userspace/folders/"),
        });
        console.log(response);

        setFolders(response.data);
      } catch (error) {

        setLoadError(true);
        console.error("Error fetching folders:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchFolders();
  }, [authRequest, attempt]);

  const showAlert = (message, type = 'success') => setAlert({ message, type });

  const handleRename = async (oldName, newName) => {
    try {
      const folderToRename = folders.find((folder) => folder.name === oldName);
      if (!folderToRename) {
        showAlert("Folder not found", "error");
        return;
      }

      const response = await authRequest({
        method: "patch",
        url: getApiUrl("userspace/folders/"),
        data: {
          folder_id: folderToRename.id,
          new_name: newName,
        },
      });
      console.log(response);
      if (response.data) {
        setFolders((prevFolders) =>
          prevFolders.map((folder) =>
            folder.id === folderToRename.id ? { ...folder, name: newName } : folder
          )
        );
        showAlert(`Folder renamed to ${newName}`, "success");
      } else {
        showAlert("Failed to rename folder", "error");
      }
    } catch (error) {
      showAlert("Failed to rename folder", "error");
      console.error("Error renaming folder:", error);
      throw error;
    }
  };

  const handleDelete = async (folderName) => {
    try {
      const folderToDelete = folders.find((folder) => folder.name === folderName);
      if (!folderToDelete) {
        showAlert("Folder not found", "error");
        return;
      }

      const response = await authRequest({
        method: "delete",
        url: getApiUrl("userspace/folders/"),
        data: {
          folder_id: folderToDelete.id,
        },
      });
      console.log(response);

      if (response.data) {
        setFolders((prevFolders) =>
          prevFolders.filter((folder) => folder.id !== folderToDelete.id)
        );
        showAlert("Folder deleted successfully", "success");
      } else {
        showAlert("Failed to delete folder", "error");
      }
    } catch (error) {
      showAlert("Failed to delete folder", "error");
      console.error("Error deleting folder:", error);
    }
  };

  const handleCreateFolder = async () => {
    if (creating) return;
    if (!newFolderName.trim()) {
      showAlert("Folder name cannot be empty", "error");
      return;
    }

    setCreating(true);
    try {
      const response = await authRequest({
        method: "post",
        url: getApiUrl("userspace/folders/"),
        data: {
          name: newFolderName,
        },
      });
      console.log(response);

      if (response.data) {
        setFolders((prev) => [...prev, response.data]);
        setNewFolderName("");
        setShowCreateFolderModal(false);
        showAlert(`Folder "${newFolderName}" created successfully`, "success");
      } else {
        showAlert("Failed to create folder", "error");
      }
    } catch (error) {
      showAlert("Failed to create folder", "error");
      console.error("Error creating folder:", error);
    } finally { setCreating(false); }
  };

  const filteredFolders = folders.filter((folder) => {
    return folder.name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const sortedFolders = [...filteredFolders].sort((a, b) => {
    switch (sortType) {
      case "Name (A-Z)":
        return a.name.localeCompare(b.name);
      case "Name (Z-A)":
        return b.name.localeCompare(a.name);
      case "Oldest":
        return new Date(a.created_date) - new Date(b.created_date);
      case "Latest":
        return new Date(b.created_date) - new Date(a.created_date);
      case "Size (Small-Large)":
        return a.size - b.size;
      case "Size (Large-Small)":
        return b.size - a.size;
      default:
        return 0;
    }
  });

  const sortOptions = [
    "Latest",
    "Oldest",
    "Name (A-Z)",
    "Name (Z-A)",
    "Size (Small-Large)",
    "Size (Large-Small)",
  ];

  const navigateToFiles = (folderId) => {
    console.log("Navigating to files with folder ID:", folderId);
    navigate(`/files/${folderId}`);
  };

  return (
    <div className="mx-auto w-full max-w-7xl">
      <LibraryToolbar loading={loading} title="Folders" description="A little structure for everything you’re learning." count={sortedFolders.length} query={searchQuery} onQueryChange={setSearchQuery} sort={sortType} onSortChange={setSortType} sortOptions={sortOptions} action={<Button onClick={() => setShowCreateFolderModal(true)} className="font-semibold"><FolderPlus aria-hidden="true" />New folder</Button>} />

      {/* Folders Grid with loading state handling similar to RecentFiles */}
      {loadError ? <LibraryLoadError onRetry={() => setAttempt(value => value + 1)} /> : loading ? (
        <FolderGridSkeleton />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3">
            {sortedFolders.map((folder) => (
              <div key={folder.id} className="w-full">
                <FolderCard
                  folderName={folder.name}
                  itemCount={folder.items}
                  size={folder.size}
                  onRename={handleRename}
                  onDelete={handleDelete}
                  onClick={() => navigateToFiles(folder.id)}
                />
              </div>
            ))}
          </div>

          {sortedFolders.length === 0 && (
            <Empty className="py-8 sm:py-12">
              <EmptyHeader>
                <EmptyMedia variant="icon" className="size-12 rounded-xl"><Folder className="size-6" strokeWidth={1.5} aria-hidden="true" /></EmptyMedia>
                <EmptyDescription>{searchQuery ? 'No matching folders. Try another name.' : 'Create a folder for your next course, project, or idea.'}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </>
      )}

      {/* Create folder dialog */}
      {showCreateFolderModal && (
        <LibraryDialog busy={creating} title="New folder" onClose={() => setShowCreateFolderModal(false)}>
          <form onSubmit={event => { event.preventDefault(); if (!creating) handleCreateFolder(); }} className="grid gap-6">
            <Field>
              <FieldLabel htmlFor="folderName">Folder name</FieldLabel>
              <Input
                disabled={creating}
                id="folderName"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                autoFocus
                placeholder="For example, Machine learning"
              />
            </Field>
            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" disabled={creating} onClick={() => { setShowCreateFolderModal(false); setNewFolderName(""); }}>Cancel</Button>
              <Button type="submit" disabled={creating || !newFolderName.trim()}>{creating ? 'Creating…' : 'Create'}</Button>
            </div>
          </form>
        </LibraryDialog>
      )}

      {/* Fixed position alert for consistent visibility */}
      {alert && (
        <div className="fixed bottom-4 left-0 right-0 flex justify-center z-50">
          <Alert
            message={alert.message}
            type={alert.type}
            onClose={() => setAlert(null)}
          />
        </div>
      )}
    </div>
  );
};

export default Folders;
