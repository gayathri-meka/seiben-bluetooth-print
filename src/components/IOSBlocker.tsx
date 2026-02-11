interface IOSBlockerProps {
  reason: string;
}

export function IOSBlocker({ reason }: IOSBlockerProps) {
  return (
    <div className="ios-blocker">
      <div className="ios-blocker-content">
        <div className="ios-blocker-icon">
          <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="#e94560" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
          </svg>
        </div>
        <h1>SEIBEN BLUETOOTH PRINT</h1>
        <h2>Platform Not Supported</h2>
        <p className="ios-blocker-reason">{reason}</p>
        <div className="ios-blocker-info">
          <h3>Requirements</h3>
          <ul>
            <li>Android device</li>
            <li>Google Chrome browser</li>
            <li>HTTPS connection</li>
            <li>Bluetooth enabled</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
