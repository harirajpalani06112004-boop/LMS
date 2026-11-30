import React, { useState, useRef } from 'react';
import { UploadCloud, FileText, CheckCircle2, X, Loader2, AlertCircle } from 'lucide-react';
import api from '../../services/api';
import toast from 'react-hot-toast';

export interface DragDropUploaderProps {
  value?: string;
  onChange: (url: string, fileData?: { name: string; size: number }) => void;
  accept?: string;
  maxSizeMB?: number;
  label?: string;
  helperText?: string;
  fileTypeLabel?: string;
  disabled?: boolean;
  className?: string;
  showPreview?: boolean;
  folder?: string;
  courseName?: string;
  moduleName?: string;
  lessonName?: string;
  cohortName?: string;
  sessionTitle?: string;
  assignmentId?: string | number;
  studentName?: string;
}

export const DragDropUploader: React.FC<DragDropUploaderProps> = ({
  value = '',
  onChange,
  accept = '*/*',
  maxSizeMB = 500,
  label,
  helperText = 'Drag & drop file here, or click to browse',
  fileTypeLabel,
  disabled = false,
  className = '',
  showPreview = true,
  folder,
  courseName,
  moduleName,
  lessonName,
  cohortName,
  sessionTitle,
  assignmentId,
  studentName,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [fileName, setFileName] = useState<string>('');
  const [fileSize, setFileSize] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const uploadFile = async (file: File) => {
    if (file.size > maxSizeMB * 1024 * 1024) {
      toast.error(`File size exceeds maximum allowed ${maxSizeMB}MB.`);
      return;
    }

    setIsUploading(true);
    setUploadProgress(10);
    setFileName(file.name);
    setFileSize(formatBytes(file.size));

    const formData = new FormData();
    formData.append('file', file);
    if (folder) formData.append('folder', folder);
    if (courseName) formData.append('course_name', courseName);
    if (moduleName) formData.append('module_name', moduleName);
    if (lessonName) formData.append('lesson_name', lessonName);
    if (cohortName) formData.append('cohort_name', cohortName);
    if (sessionTitle) formData.append('session_title', sessionTitle);
    if (assignmentId) formData.append('assignment_id', String(assignmentId));
    if (studentName) formData.append('student_name', studentName);

    try {
      const res = await api.post('core/upload/', formData, {
        timeout: 0,
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setUploadProgress(Math.min(95, percent));
          }
        },
      });

      setUploadProgress(100);
      const url = res.data?.cloud_url || res.data?.file_url || res.data?.url || res.data?.local_url || '';
      onChange(url, { name: file.name, size: file.size });
      toast.success('File uploaded successfully!');
    } catch (err: any) {
      console.error('File upload error:', err);
      toast.error(err.response?.data?.message || 'Failed to upload file.');
      setFileName('');
      setFileSize('');
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled && !isUploading) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (disabled || isUploading) return;

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      uploadFile(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      uploadFile(file);
    }
  };

  const handleRemove = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (value) {
      try {
        await api.delete('core/upload', { data: { key: value } });
      } catch (err) {
        // Safe ignore
      }
    }
    onChange('');
    setFileName('');
    setFileSize('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    toast.success('File removed.');
  };

  const isImage = value && /\.(png|jpe?g|webp|gif|svg)$/i.test(value);

  return (
    <div className={`w-full space-y-1.5 ${className}`}>
      {label && (
        <label className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          {label}
        </label>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        onChange={handleFileChange}
        disabled={disabled || isUploading}
        className="hidden"
      />

      {value ? (
        /* Uploaded state */
        <div className="relative flex items-center justify-between p-3.5 bg-card/80 border border-primary/30 rounded-xl shadow-sm transition-all hover:border-primary/50">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {isImage && showPreview ? (
              <img
                src={value}
                alt="Upload preview"
                className="h-10 w-10 rounded-lg object-cover border border-border shadow-xs shrink-0"
              />
            ) : (
              <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 border border-primary/20">
                <FileText size={20} />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-bold text-foreground truncate">
                  {fileName || value.split('/').pop() || 'Uploaded Document'}
                </p>
                <CheckCircle2 size={13} className="text-emerald-500 shrink-0" />
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                {fileSize && <span className="text-[10px] text-muted-foreground font-mono">{fileSize}</span>}
                <span className="text-[10px] text-primary/80 font-semibold truncate">
                  Cloud Storage Synced
                </span>
                <a
                  href={value}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[10px] text-primary hover:underline font-bold"
                  onClick={(e) => e.stopPropagation()}
                >
                  View
                </a>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRemove}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors ml-2 shrink-0 cursor-pointer"
            title="Remove file"
          >
            <X size={15} />
          </button>
        </div>
      ) : (
        /* Dropzone state */
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => !disabled && !isUploading && fileInputRef.current?.click()}
          className={`
            relative flex flex-col items-center justify-center p-5 rounded-2xl border-2 border-dashed
            transition-all duration-200 cursor-pointer text-center select-none
            ${
              isDragging
                ? 'border-primary bg-primary/10 scale-[1.01]'
                : 'border-border/80 hover:border-primary/50 bg-muted/20 hover:bg-muted/40'
            }
            ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
          `}
        >
          {isUploading ? (
            <div className="w-full max-w-[220px] flex flex-col items-center gap-2 py-2">
              <Loader2 size={24} className="text-primary animate-spin" />
              <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden border border-border">
                <div
                  className="bg-primary h-full transition-all duration-200 rounded-full"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <div className="text-center">
                {uploadProgress >= 95 ? (
                  <p className="text-[10px] font-bold text-primary animate-pulse">
                    Processing & finalizing storage...
                  </p>
                ) : (
                  <p className="text-[10px] font-bold text-muted-foreground">
                    Uploading... {uploadProgress}%
                  </p>
                )}
                {fileSize && (
                  <span className="text-[9px] text-muted-foreground font-mono block mt-0.5">
                    {fileName} ({fileSize})
                  </span>
                )}
              </div>
            </div>
          ) : (
            <>
              <div
                className={`
                  p-3 rounded-2xl mb-2 transition-transform duration-200
                  ${isDragging ? 'bg-primary text-primary-foreground scale-110' : 'bg-primary/10 text-primary'}
                `}
              >
                <UploadCloud size={20} />
              </div>

              <p className="text-xs font-bold text-foreground">
                {isDragging ? 'Drop file here to upload' : helperText}
              </p>

              <p className="text-[10px] text-muted-foreground mt-1">
                {fileTypeLabel || `Supports files up to ${maxSizeMB}MB`}
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default DragDropUploader;

