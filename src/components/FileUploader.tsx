import { useRef } from 'react';

interface FileUploaderProps {
  disabled: boolean;
  onFileSelect: (file: File) => void;
  fileName: string | null;
  fileType: string | null;
}

const ACCEPT = '.txt,.pdf,.png,.jpg,.jpeg,.gif,.bmp,.webp';

export function FileUploader({
  disabled,
  onFileSelect,
  fileName,
  fileType,
}: FileUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelect(file);
    }
  };

  const handleClick = () => {
    inputRef.current?.click();
  };

  return (
    <div className="section file-uploader">
      <h2>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14,2 14,8 20,8" />
          <line x1="12" y1="18" x2="12" y2="12" />
          <line x1="9" y1="15" x2="12" y2="12" />
          <line x1="15" y1="15" x2="12" y2="12" />
        </svg>
        {' '}Upload File
      </h2>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        onChange={handleChange}
        hidden
      />

      <button
        className="btn btn-primary upload-btn"
        onClick={handleClick}
        disabled={disabled}
      >
        {fileName ? 'Change File' : 'Choose File'}
      </button>

      {fileName && (
        <div className="file-info">
          <span className="file-name">{fileName}</span>
          <span className="file-type-badge">{fileType?.toUpperCase()}</span>
        </div>
      )}

      {disabled && !fileName && (
        <p className="hint">Connect a printer first</p>
      )}
    </div>
  );
}
