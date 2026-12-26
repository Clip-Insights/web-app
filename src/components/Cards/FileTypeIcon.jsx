import PropTypes from 'prop-types';
import {
  File,
  FileText,
  FileSpreadsheet,
  FileImage,
  FileVideo,
  FileAudio,
  FileArchive,
  FileCode,
  Presentation,
} from 'lucide-react';

const types = [
  { extensions: ['pdf'], icon: FileText, label: 'PDF', color: 'text-destructive bg-destructive/10' },
  {
    extensions: ['doc', 'docx', 'odt', 'rtf'],
    icon: FileText,
    label: 'DOC',
    color: 'text-secondary-foreground bg-secondary',
  },
  {
    extensions: ['xls', 'xlsx', 'csv', 'ods'],
    icon: FileSpreadsheet,
    label: 'XLS',
    color: 'text-success bg-success/10',
  },
  { extensions: ['txt', 'md'], icon: FileText, label: 'TXT', color: 'text-muted-foreground bg-background' },
  { extensions: ['ppt', 'pptx', 'odp'], icon: Presentation, label: 'PPT', color: 'text-warning bg-warning/10' },
  {
    extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'],
    icon: FileImage,
    label: 'IMG',
    color: 'text-muted-foreground bg-background',
  },
  { extensions: ['mp4', 'mov', 'webm'], icon: FileVideo, label: 'VID', color: 'text-muted-foreground bg-background' },
  { extensions: ['mp3', 'wav', 'm4a'], icon: FileAudio, label: 'AUD', color: 'text-muted-foreground bg-background' },
  {
    extensions: ['zip', 'rar', '7z', 'tar', 'gz'],
    icon: FileArchive,
    label: 'ZIP',
    color: 'text-muted-foreground bg-background',
  },
  {
    extensions: ['js', 'jsx', 'ts', 'tsx', 'py', 'json', 'html', 'css'],
    icon: FileCode,
    label: 'CODE',
    color: 'text-muted-foreground bg-background',
  },
];

export default function FileTypeIcon({ name, size = 'md' }) {
  const extension = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
  const {
    icon: Icon,
    label,
    color,
  } = types.find((type) => type.extensions.includes(extension)) || {
    icon: File,
    label: 'FILE',
    color: 'text-muted-foreground bg-background',
  };
  const small = size === 'sm';
  return (
    <span
      aria-hidden="true"
      className={`file-icon flex shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg ${small ? 'size-8' : 'size-10'} ${color}`}
    >
      <Icon size={small ? 15 : 18} strokeWidth={1.5} />
      <span className={`${small ? 'text-[7px]' : 'text-[8px]'} font-semibold leading-none tracking-wide`}>{label}</span>
    </span>
  );
}
FileTypeIcon.propTypes = { name: PropTypes.string.isRequired, size: PropTypes.oneOf(['sm', 'md']) };
