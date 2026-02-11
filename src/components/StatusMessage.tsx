export type StatusType = 'success' | 'error' | 'info';

interface StatusMessageProps {
  type: StatusType;
  message: string;
  onDismiss?: () => void;
}

export function StatusMessage({ type, message, onDismiss }: StatusMessageProps) {
  if (!message) return null;

  return (
    <div className={`status-message status-${type}`} onClick={onDismiss}>
      <span className="status-icon">
        {type === 'success' && (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22,4 12,14.01 9,11.01" />
          </svg>
        )}
        {type === 'error' && (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="15" y1="9" x2="9" y2="15" />
            <line x1="9" y1="9" x2="15" y2="15" />
          </svg>
        )}
        {type === 'info' && (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="16" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
          </svg>
        )}
      </span>
      <span className="status-text">{message}</span>
      {onDismiss && <span className="status-dismiss">&times;</span>}
    </div>
  );
}
