import { useRef, useState, useCallback, useEffect } from 'react';
import type { DishPhoto } from '../types';

/**
 * Creates a DishPhoto from raw canvas capture data.
 * Extracted as a pure function for testability.
 */
export function createDishPhoto(base64Data: string, width: number, height: number): DishPhoto {
  return {
    imageData: base64Data,
    capturedAt: new Date().toISOString(),
    dimensions: { width, height },
  };
}

interface CameraModuleProps {
  onPhotoCapture: (photo: DishPhoto) => void;
  onError: (error: string) => void;
}

const CAMERA_CONSTRAINTS: MediaStreamConstraints = {
  video: {
    facingMode: { ideal: 'environment' },
    width: { ideal: 1920 },
    height: { ideal: 1080 },
    // Indoor lighting optimizations
    // @ts-expect-error - advanced constraints not in all TS defs
    whiteBalance: { ideal: 'auto' },
    exposureMode: { ideal: 'continuous' },
    zoom: { ideal: 1 },
  },
  audio: false,
};

const JPEG_QUALITY = 0.8;

/**
 * Detects whether the user is on iOS Safari or Android Chrome
 * to show the right permission instructions.
 */
function detectBrowser(): 'ios-safari' | 'android-chrome' | 'other' {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua) && /Safari/i.test(ua)) {
    return 'ios-safari';
  }
  if (/Android/i.test(ua) && /Chrome/i.test(ua)) {
    return 'android-chrome';
  }
  return 'other';
}

function PermissionInstructions() {
  const browser = detectBrowser();

  if (browser === 'ios-safari') {
    return (
      <div style={styles.instructionsBox}>
        <p style={styles.instructionsLabel}>On iPhone (Safari):</p>
        <ol style={styles.instructionsList}>
          <li style={styles.instructionStep}>Open <strong>Settings</strong> on your phone</li>
          <li style={styles.instructionStep}>Scroll down and tap <strong>Safari</strong></li>
          <li style={styles.instructionStep}>Tap <strong>Camera</strong></li>
          <li style={styles.instructionStep}>Select <strong>Allow</strong></li>
        </ol>
      </div>
    );
  }

  if (browser === 'android-chrome') {
    return (
      <div style={styles.instructionsBox}>
        <p style={styles.instructionsLabel}>On Android (Chrome):</p>
        <ol style={styles.instructionsList}>
          <li style={styles.instructionStep}>Tap the <strong>lock icon</strong> in the address bar</li>
          <li style={styles.instructionStep}>Tap <strong>Permissions</strong></li>
          <li style={styles.instructionStep}>Tap <strong>Camera</strong></li>
          <li style={styles.instructionStep}>Select <strong>Allow</strong></li>
        </ol>
      </div>
    );
  }

  return (
    <div style={styles.instructionsBox}>
      <p style={styles.instructionsLabel}>To enable your camera:</p>
      <ol style={styles.instructionsList}>
        <li style={styles.instructionStep}>Check your browser's address bar for a camera icon</li>
        <li style={styles.instructionStep}>Tap it and <strong>Allow</strong> camera access</li>
        <li style={styles.instructionStep}>Or open your browser settings and enable camera for this site</li>
      </ol>
    </div>
  );
}

/**
 * Resets the camera zoom to the minimum supported level.
 * On mobile devices with multi-lens cameras, getUserMedia often defaults
 * to a telephoto lens with high zoom. This forces the widest (1x) view.
 * Best-effort -- silently no-ops if zoom is unsupported or fails.
 */
export async function applyMinimumZoom(stream: MediaStream): Promise<void> {
  try {
    const [track] = stream.getVideoTracks();
    if (!track) return;

    // getCapabilities() and zoom are not in all TypeScript definitions
    // @ts-expect-error - getCapabilities not in all TS defs
    const capabilities = track.getCapabilities?.();
    if (!capabilities?.zoom) return;

    const minZoom = capabilities.zoom.min;
    // @ts-expect-error - zoom constraint not in all TS defs
    await track.applyConstraints({ advanced: [{ zoom: minZoom }] });
  } catch {
    // Best-effort: zoom adjustment is not critical
  }
}

export function CameraModule({ onPhotoCapture, onError }: CameraModuleProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsStreaming(false);
  }, []);

  const requestAccess = useCallback(async () => {
    setPermissionDenied(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia(CAMERA_CONSTRAINTS);
      streamRef.current = stream;

      // Reset zoom to minimum to prevent telephoto lens default on mobile
      await applyMinimumZoom(stream);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setIsStreaming(true);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        setPermissionDenied(true);
      } else {
        onError('Could not access the camera. Please make sure your device has a camera available.');
      }
    }
  }, [onError]);

  const capturePhoto = useCallback(async (): Promise<DishPhoto | null> => {
    const video = videoRef.current;
    if (!video || !isStreaming) return null;

    setIsCapturing(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        onError('Failed to create canvas context for photo capture.');
        return null;
      }

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
      const imageData = dataUrl.replace(/^data:image\/jpeg;base64,/, '');

      return createDishPhoto(imageData, canvas.width, canvas.height);
    } finally {
      setIsCapturing(false);
    }
  }, [isStreaming, onError]);

  const handleCapture = useCallback(async () => {
    const photo = await capturePhoto();
    if (photo) {
      stopCamera();
      onPhotoCapture(photo);
    }
  }, [capturePhoto, stopCamera, onPhotoCapture]);

  // Auto-open camera on mount
  useEffect(() => {
    requestAccess();
  }, [requestAccess]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  if (permissionDenied) {
    return (
      <div style={styles.container}>
        <div style={styles.deniedOverlay}>
          <div style={styles.deniedIcon} role="img" aria-label="Camera blocked">
            📷
          </div>
          <h2 style={styles.deniedTitle}>Camera Access Needed</h2>
          <p style={styles.deniedSubtitle}>
            To analyze your dish, we need access to your camera. Here's how to
            enable it:
          </p>

          <PermissionInstructions />

          <button onClick={requestAccess} style={styles.tryAgainButton}>
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={styles.video}
      />

      {isStreaming && (
        <button
          onClick={handleCapture}
          disabled={isCapturing}
          style={{
            ...styles.captureButton,
            ...(isCapturing ? styles.captureButtonDisabled : {}),
          }}
          aria-label="Capture photo"
        >
          <span style={styles.captureButtonInner} />
        </button>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: 'relative',
    width: '100%',
    minHeight: '100dvh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#0a0a0a',
    overflow: 'hidden',
  },
  video: {
    width: '100%',
    height: '100dvh',
    objectFit: 'cover',
    background: '#111',
    display: 'block',
  },
  startButton: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    padding: '14px 32px',
    fontSize: 16,
    fontWeight: 600,
    color: '#fff',
    background: 'rgba(200, 170, 100, 0.85)',
    border: 'none',
    borderRadius: 8,
    cursor: 'pointer',
  },
  captureButton: {
    position: 'absolute',
    bottom: 20,
    left: '50%',
    transform: 'translateX(-50%)',
    width: 68,
    height: 68,
    borderRadius: '50%',
    border: '4px solid rgba(255,255,255,0.8)',
    background: 'transparent',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
  },
  captureButtonDisabled: {
    opacity: 0.5,
    cursor: 'not-allowed',
  },
  captureButtonInner: {
    display: 'block',
    width: 54,
    height: 54,
    borderRadius: '50%',
    background: '#fff',
  },
  deniedOverlay: {
    padding: '32px 24px',
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    textAlign: 'center' as const,
  },
  deniedIcon: {
    fontSize: 48,
    marginBottom: 12,
    opacity: 0.8,
  },
  deniedTitle: {
    margin: '0 0 8px',
    fontSize: 20,
    fontWeight: 600,
    color: '#f5f0e8',
  },
  deniedSubtitle: {
    margin: '0 0 20px',
    fontSize: 14,
    color: 'rgba(245, 240, 232, 0.7)',
    lineHeight: 1.5,
  },
  instructionsBox: {
    width: '100%',
    background: 'rgba(200, 170, 100, 0.1)',
    border: '1px solid rgba(200, 170, 100, 0.25)',
    borderRadius: 10,
    padding: '16px 20px',
    marginBottom: 24,
    textAlign: 'left' as const,
  },
  instructionsLabel: {
    margin: '0 0 8px',
    fontSize: 13,
    fontWeight: 600,
    color: 'rgba(200, 170, 100, 0.9)',
    textTransform: 'uppercase' as const,
    letterSpacing: 0.5,
  },
  instructionsList: {
    margin: 0,
    paddingLeft: 20,
  },
  instructionStep: {
    fontSize: 14,
    color: 'rgba(245, 240, 232, 0.85)',
    lineHeight: 1.7,
  },
  tryAgainButton: {
    padding: '12px 36px',
    fontSize: 16,
    fontWeight: 600,
    color: '#0a0a0a',
    background: 'rgba(200, 170, 100, 0.9)',
    border: 'none',
    borderRadius: 8,
    cursor: 'pointer',
  },
};
