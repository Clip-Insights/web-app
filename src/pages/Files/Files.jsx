import Notice from '../../components/Feedback/Notice';
import { fetchMyPlan } from '../../services/planService';
import { validateUpload } from '../../services/fileService';
import { FileListSkeleton } from '../../components/Loading/Skeletons';
import useBulkFileActions from '../../hooks/useBulkFileActions';
import LibraryLoadError from "../../components/Cards/LibraryLoadError";
import { useState, useRef, useEffect, useCallback } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader } from "@/components/ui/empty";
import FileList from "../../components/Cards/FileList";
import Alert from "../../components/Cards/Alert";
import { getApiUrl } from "../../services/apiService";
import { useAuth } from "../../context/AuthContext";
import LibraryToolbar from "../../components/Cards/LibraryToolbar";
import { Link } from "react-router-dom";
import { useParams } from 'react-router-dom';

const Files = () => {
  let { folder_id } = useParams();
  if (!folder_id) {
    folder_id = -1;
  }

  const { authRequest } = useAuth();
  const [files, setFiles] = useState([]);
  const bulkAction = useBulkFileActions(setFiles, folder_id);
  const [folders, setFolders] = useState([]);
  const [foldersLoading, setFoldersLoading] = useState(true);
  const [foldersError, setFoldersError] = useState(false);
  const [alert, setAlert] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortType, setSortType] = useState("Latest");
  const [title, setTitle] = useState("All files");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [uploadLimits, setUploadLimits] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    let active = true;
    setLoading(true); setLoadError(false);
    const url = folder_id === -1 ? 'userspace/files/' : `userspace/folder-files/?folder_id=${folder_id}`;
    authRequest({ method: 'get', url: getApiUrl(url) }).then(response => {
      if (!active) return;
      setFiles(response.data.files || []);
      setTitle(response.data.folder_name || 'All files');
    }).catch(error => { if (active) setLoadError(error.response?.status || true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [folder_id, authRequest, attempt]);

  const fetchFolders = useCallback(async () => {
    setFoldersLoading(true);
    setFoldersError(false);
    try {
      const response = await authRequest({
        method: "get",
        url: getApiUrl("userspace/folders/"),
      });

      setFolders(response.data);
    } catch (error) {
      setFoldersError(true);
      console.error("Error fetching folders:", error);

    } finally {
      setFoldersLoading(false);
    }
  }, [authRequest]);

  useEffect(() => { fetchFolders(); }, [fetchFolders]);

  const showAlert = (message, type = 'success') => setAlert({ message, type });

  const handleRename = async (oldName, newName) => {
    const fileIndex = files.findIndex((file) => file.name === oldName);
    const file = files[fileIndex];
    console.log(file);

    try {
      const response = await authRequest({
        method: "patch",
        url: getApiUrl("userspace/files/"),
        data: {
          file_id: file.id,
          new_name: newName
        }
      });
      console.log(response.data);
      // Update the file name in the UI
      setFiles((prevFiles) => {
        const newFiles = [...prevFiles];
        newFiles[fileIndex] = { ...file, name: newName };
        return newFiles;
      });
      showAlert("File renamed successfully", "success");
    } catch (error) {
      console.error("Error renaming file:", error);
      showAlert("Failed to rename file", "error");
      throw error;
    }
  };

  const handleDelete = (fileName) => {
    const fileIndex = files.findIndex((file) => file.name === fileName);
    const file = files[fileIndex];

      return authRequest({
        method: "delete",
        url: getApiUrl("userspace/files/"),
        data: { file_id: file.id }
      })
      .then(() => {
        // Update the UI
        setFiles((prevFiles) =>
          prevFiles.filter((file) => file.name !== fileName)
        );
        showAlert("File deleted successfully", "success");
      })
      .catch((error) => {
        console.error("Error deleting file:", error);
        showAlert("Failed to delete file", "error");
      });
  };

  // Add the handleMove function
  const handleMove = async (fileId, newFolderId) => {
    try {
      const response = await authRequest({
        method: "patch",
        url: getApiUrl("userspace/files/"),
        data: {
          file_id: fileId,
          folder_id: newFolderId
        }
      });

      console.log("Move response:", response.data);

      // If we're currently viewing all files, just update the folder_id
      if (folder_id === -1) {
        setFiles(prevFiles =>
          prevFiles.map(file =>
            file.id === fileId ? { ...file, folder_id: newFolderId } : file
          )
        );
      } else {
        // If we're viewing a specific folder, remove the file from the current view
        setFiles(prevFiles => prevFiles.filter(file => file.id !== fileId));
      }

      // Show success message
      showAlert(response.data.message || "File moved successfully", "success");
    } catch (error) {
      console.error("Error moving file:", error);
      showAlert(error.response?.data?.error || "Failed to move file", "error");
      throw error;
    }
  };

  const handleUpload = () => {
    setUploadError('');
    fileInputRef.current.click();
  };

  const handleFileChange = async (e) => {
    const uploadedFile = e.target.files[0]; // Get the first file only

    if (uploadedFile && !uploading) {
      setUploading(true);
      setUploadError('');
      const formData = new FormData();
      formData.append("file", uploadedFile); // Append a single file

      if (folder_id && folder_id !== -1) {
        formData.append("folder_id", folder_id);
      }
      try {
        const { plan } = await fetchMyPlan(authRequest);
        setUploadLimits(plan);
        const validation = validateUpload(uploadedFile, plan);
        if (validation) { setUploadError(validation); return; }
        const response = await authRequest({
          method: "post",
          url: getApiUrl("userspace/files/"),
          data: formData,
          headers: {
            "Content-Type": "multipart/form-data"
          }
        });

        // Update the UI with the new file
        const newFile = {
          id: response.data.file.id,
          name: response.data.file.name,
          path: response.data.file.path,
          created_date: response.data.file.created_date,
          folder_id: response.data.file.folder_id,
          size: response.data.file.size,
        };

        setFiles((prev) => [...prev, newFile]);
        showAlert("File uploaded successfully", "success");
      } catch (error) {
        console.error("Error uploading file:", error);
        // Plan-limit rejections (429) carry a user-facing message from the backend.
        const detail = error.response?.data;
        setUploadError(detail?.message || detail?.error || 'Your file couldn’t be uploaded. Check your connection and try again.');
      } finally {
        setUploading(false);
        e.target.value = '';
      }
    }

    // Reset the input
    e.target.value = "";
  };

  // Apply search filter
  const filteredFiles = files.filter((file) => {
    const matchesSearch = file.name
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    return matchesSearch;
  });

  // Apply sorting
  const sortedFiles = [...filteredFiles].sort((a, b) => {
    switch (sortType) {
      case "Name (A-Z)":
        return a.name.localeCompare(b.name);
      case "Name (Z-A)":
        return b.name.localeCompare(a.name);
      case "Oldest":
        return new Date(a.created_date) - new Date(b.created_date);
      case "Latest":
        return new Date(b.created_date) - new Date(a.created_date);
      case 'Size (Small-Large)':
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

  return (
    <div className="mx-auto max-w-7xl">
      <LibraryToolbar loading={loading} title={title} description="Your saved PDFs, ready for another look." count={sortedFiles.length} query={searchQuery} onQueryChange={setSearchQuery} sort={sortType} onSortChange={setSortType} sortOptions={sortOptions} action={<Button disabled={uploading} aria-busy={uploading} onClick={handleUpload} className="font-semibold"><Upload aria-hidden="true" />{uploading ? 'Uploading…' : 'Upload PDF'}</Button>}>
        {folder_id !== -1 && <Button asChild variant="link" className="mb-5 h-auto px-0"><Link to="/folders">← All folders</Link></Button>}
      </LibraryToolbar>
      <input type="file" ref={fileInputRef} onChange={handleFileChange} accept=".pdf,application/pdf" className="hidden" />

      <p className="mb-4 text-xs text-muted-foreground">PDF files{uploadLimits ? ` · Up to ${uploadLimits.max_file_size_mb} MB per file on your plan` : ' · Size and storage limits depend on your plan'}.</p>
      {uploadError && <div className="mb-5"><Notice tone="error" action={<Button variant="link" onClick={handleUpload} className="h-11 px-0">Choose a file</Button>}>{uploadError}</Notice></div>}
      {/* Library content */}
      {loadError ? <LibraryLoadError onRetry={() => setAttempt(value => value + 1)} unavailable={folder_id !== -1 && [400, 403, 404].includes(loadError)} /> : loading ? (
        <FileListSkeleton />
      ) : (
        <>
          {sortedFiles.length > 0 && <FileList onBulkAction={bulkAction} key={`${folder_id}:${searchQuery}:${sortType}`} files={sortedFiles} label={title} onRename={handleRename} onDelete={handleDelete} onMove={handleMove} folders={folders} foldersLoading={foldersLoading} foldersError={foldersError} onRetryFolders={fetchFolders} />}

          {sortedFiles.length === 0 && (
            <Empty className="py-8 sm:py-12">
              <EmptyHeader>
                <h2 data-slot="empty-title" className="text-lg font-semibold tracking-tight">{searchQuery ? 'No matching files' : 'Your next study session starts here'}</h2>
                <EmptyDescription>{searchQuery ? 'Try another name, or clear your search.' : 'Upload a PDF from Clip Insights to keep your screenshots, notes, and insights together.'}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent><Button variant="outline" onClick={searchQuery ? () => setSearchQuery('') : handleUpload}>{searchQuery ? 'Clear search' : 'Upload your first PDF'}</Button></EmptyContent>
            </Empty>
          )}
        </>
      )}

      {alert && (
        <Alert
          message={alert.message}
          type={alert.type}
          onClose={() => setAlert(null)}
        />
      )}
    </div>
  );
};

export default Files;
