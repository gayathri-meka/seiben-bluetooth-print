export function isIOS(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function isAndroid(): boolean {
  return /Android/i.test(navigator.userAgent);
}

export function isChrome(): boolean {
  return /Chrome/i.test(navigator.userAgent) && !/Edge|OPR|Opera/i.test(navigator.userAgent);
}

export function hasWebBluetooth(): boolean {
  return 'bluetooth' in navigator;
}

export function isSecureContext(): boolean {
  return window.isSecureContext;
}

export interface PlatformCheck {
  supported: boolean;
  reason?: string;
}

export function checkPlatformSupport(): PlatformCheck {
  if (isIOS()) {
    return {
      supported: false,
      reason: 'iOS does not support Web Bluetooth API. This app is designed for Android devices only. Apple has not implemented the Web Bluetooth specification in Safari or any iOS browser engine.',
    };
  }

  if (!hasWebBluetooth()) {
    return {
      supported: false,
      reason: 'Your browser does not support the Web Bluetooth API. Please use Google Chrome on an Android device.',
    };
  }

  if (!isSecureContext()) {
    return {
      supported: false,
      reason: 'Web Bluetooth requires a secure context (HTTPS). Please access this app over HTTPS.',
    };
  }

  return { supported: true };
}
