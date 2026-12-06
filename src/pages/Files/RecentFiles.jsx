import { FileListSkeleton } from '../../components/Loading/Skeletons';
import useBulkFileActions from '../../hooks/useBulkFileActions';
import LibraryLoadError from "../../components/Cards/LibraryLoadError";
import { useState, useEffect, useCallback } from 'react'
import { ArrowRight } from 'lucide-react'
import FileList from '../../components/Cards/FileList'
import Alert from '../../components/Cards/Alert'
import { getApiUrl } from '../../services/apiService'
import { useAuth } from '../../context/AuthContext'
import { Link } from 'react-router-dom'
import { FolderPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from '@/components/ui/empty'

const RecentFiles = () => {
    const { authRequest } = useAuth()
    const [files, setFiles] = useState([])
    const bulkAction = useBulkFileActions(setFiles);
    const [folders, setFolders] = useState([]);
    const [foldersLoading, setFoldersLoading] = useState(true);
    const [foldersError, setFoldersError] = useState(false);
    const [alert, setAlert] = useState(null)
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState(false);

    const fetchRecentFiles = useCallback(async () => {
        setLoading(true)
        setLoadError(false);
        try {
            const response = await authRequest({
                method: "get",
                url: getApiUrl("userspace/files/?number_of_files=4"),
            })

            console.log("Recent files fetched:", response.data)
            setFiles(response.data.files || [])
            setLoading(false)
        } catch (error) {
            setLoadError(true);
            console.error("Error fetching recent files:", error)

            setLoading(false)
        }
    }, [authRequest]);

    const fetchFolders = useCallback(async () => {
        setFoldersLoading(true);
        setFoldersError(false);
        try {
            const response = await authRequest({
                method: "get",
                url: getApiUrl("userspace/folders/"),
            })

            console.log("Folders fetched:", response.data)
            setFolders(response.data)
        } catch (error) {
            setFoldersError(true);
            console.error("Error fetching folders:", error)

        } finally {
            setFoldersLoading(false);
        }
    }, [authRequest]);

    useEffect(() => { fetchRecentFiles(); fetchFolders(); }, [fetchRecentFiles, fetchFolders]);

    const showAlert = (message, type = 'success') => setAlert({ message, type });

    const handleRename = async (oldName, newName) => {
        const fileIndex = files.findIndex((file) => file.name === oldName)
        if (fileIndex === -1) return

        const file = files[fileIndex]
        try {
            const response = await authRequest({
                method: "patch",
                url: getApiUrl("userspace/files/"),
                data: {
                    file_id: file.id,
                    new_name: newName
                }
            })

            console.log(response.data)
            // Update the file name in the UI
            setFiles((prevFiles) => {
                const newFiles = [...prevFiles]
                newFiles[fileIndex] = { ...file, name: newName }
                return newFiles
            })
            showAlert("File renamed successfully", "success")
        } catch (error) {
            console.error("Error renaming file:", error)
            showAlert("Failed to rename file", "error")
      throw error;
        }
    }

    const handleDelete = async (fileName) => {
        const fileIndex = files.findIndex((file) => file.name === fileName)
        if (fileIndex === -1) return

        const file = files[fileIndex]

        try {
            const response = await authRequest({
                method: "delete",
                url: getApiUrl("userspace/files/"),
                data: { file_id: file.id }
            })

            console.log(response.data)
            // Update the UI
            setFiles((prevFiles) =>
                prevFiles.filter((file) => file.name !== fileName)
            )
            showAlert("File deleted successfully", "success")
        } catch (error) {
            console.error("Error deleting file:", error)
            showAlert("Failed to delete file", "error")
        }
    }

    const handleMove = async (fileId, newFolderId) => {
        try {
            const response = await authRequest({
                method: "patch",
                url: getApiUrl("userspace/files/"),
                data: {
                    file_id: fileId,
                    folder_id: newFolderId
                }
            })

            console.log("Move response:", response.data)

            // Update the file's folder_id or remove it from the list
            setFiles(prevFiles =>
                prevFiles.map(file =>
                    file.id === fileId ? { ...file, folder_id: newFolderId } : file
                )
            )

            // Show success message
            showAlert(response.data.message || "File moved successfully", "success")
        } catch (error) {
            console.error("Error moving file:", error)
            showAlert(error.response?.data?.error || "Failed to move file", "error")
            throw error
        }
    }

    return (
        // Sized by the parent (Dashboard) container so the section aligns
        // with the cards above instead of centering itself independently.
        <div className="w-full mt-8">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 sm:mb-6 gap-3">
                <h2 className="text-lg font-semibold">Recently saved</h2>
                <Button asChild variant="ghost" className="px-3 text-primary hover:bg-card hover:text-primary">
                    <Link to="/files">All files<ArrowRight aria-hidden="true" /></Link>
                </Button>
            </div>

            {loadError ? <LibraryLoadError onRetry={fetchRecentFiles} /> : loading ? (
                <FileListSkeleton compact />
            ) : files.length > 0 ? (
                <FileList onBulkAction={bulkAction} files={files} compact label="Recently saved" onRename={handleRename} onDelete={handleDelete} onMove={handleMove} folders={folders} foldersLoading={foldersLoading} foldersError={foldersError} onRetryFolders={fetchFolders} />
            ) : null}

            {!loading && !loadError && files.length === 0 && (
                <Empty className="py-8 sm:py-12">
                    <EmptyHeader>
                        <EmptyMedia variant="icon" className="size-12 rounded-xl"><FolderPlus className="size-6" strokeWidth={1.5} aria-hidden="true" /></EmptyMedia>
                        <EmptyDescription>No recent files found.</EmptyDescription>
                    </EmptyHeader>
                </Empty>
            )}

            {/* Fixed position alert for better visibility on all screen sizes */}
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
    )
}

export default RecentFiles
