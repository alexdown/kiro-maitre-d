import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CameraModule, applyMinimumZoom } from './CameraModule';

// Mock MediaStream and tracks
function createMockStream(opts?: { zoomCapabilities?: { min: number; max: number } }) {
  const applyConstraints = vi.fn().mockResolvedValue(undefined);
  const track = {
    stop: vi.fn(),
    kind: 'video' as const,
    ...(opts?.zoomCapabilities
      ? {
          getCapabilities: () => ({ zoom: opts.zoomCapabilities }),
          applyConstraints,
        }
      : {}),
  };
  return {
    getTracks: () => [track],
    getVideoTracks: () => [track],
    _track: track,
    _applyConstraints: applyConstraints,
  } as unknown as MediaStream;
}

// Mock video element play behavior
const mockVideoWidth = 1920;
const mockVideoHeight = 1080;

beforeEach(() => {
  // Mock getUserMedia
  Object.defineProperty(navigator, 'mediaDevices', {
    value: {
      getUserMedia: vi.fn(),
    },
    writable: true,
    configurable: true,
  });

  // Mock HTMLVideoElement.play
  vi.spyOn(HTMLVideoElement.prototype, 'play').mockImplementation(function (this: HTMLVideoElement) {
    Object.defineProperty(this, 'videoWidth', { value: mockVideoWidth, configurable: true });
    Object.defineProperty(this, 'videoHeight', { value: mockVideoHeight, configurable: true });
    return Promise.resolve();
  });

  // Mock canvas getContext
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage: vi.fn(),
  } as unknown as CanvasRenderingContext2D);

  // Mock toDataURL
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
    'data:image/jpeg;base64,/9j/fakebase64data'
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('CameraModule', () => {
  it('auto-requests camera access on mount', async () => {
    const mockStream = createMockStream();
    vi.mocked(navigator.mediaDevices.getUserMedia).mockResolvedValue(mockStream);

    render(<CameraModule onPhotoCapture={vi.fn()} onError={vi.fn()} />);

    await waitFor(() => {
      expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(1);
    });
  });

  it('requests camera access with rear camera, indoor lighting, and zoom constraints', async () => {
    const mockStream = createMockStream();
    vi.mocked(navigator.mediaDevices.getUserMedia).mockResolvedValue(mockStream);

    render(<CameraModule onPhotoCapture={vi.fn()} onError={vi.fn()} />);

    await waitFor(() => {
      expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(1);
    });

    const constraints = vi.mocked(navigator.mediaDevices.getUserMedia).mock.calls[0][0] as MediaStreamConstraints;
    const videoConstraints = constraints.video as MediaTrackConstraints & Record<string, unknown>;

    // Rear camera
    expect(videoConstraints.facingMode).toEqual({ ideal: 'environment' });
    // Indoor lighting: white balance
    expect(videoConstraints.whiteBalance).toEqual({ ideal: 'auto' });
    // Zoom: prevent mobile telephoto lens default
    expect(videoConstraints.zoom).toEqual({ ideal: 1 });
    // No audio
    expect(constraints.audio).toBe(false);
  });

  it('displays the live viewfinder and capture button after camera access is granted', async () => {
    const mockStream = createMockStream();
    vi.mocked(navigator.mediaDevices.getUserMedia).mockResolvedValue(mockStream);

    render(<CameraModule onPhotoCapture={vi.fn()} onError={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Capture photo' })).toBeInTheDocument();
    });

    // Video element should have the stream as srcObject
    const video = document.querySelector('video');
    expect(video).toBeTruthy();
    expect(video!.srcObject).toBe(mockStream);
  });

  it('shows inline permission denied UI when camera permission is denied', async () => {
    const onError = vi.fn();
    const deniedException = new DOMException('Permission denied', 'NotAllowedError');
    vi.mocked(navigator.mediaDevices.getUserMedia).mockRejectedValue(deniedException);

    render(<CameraModule onPhotoCapture={vi.fn()} onError={onError} />);

    await waitFor(() => {
      expect(screen.getByText('Camera Access Needed')).toBeInTheDocument();
    });

    // Should NOT call onError — the component handles it inline
    expect(onError).not.toHaveBeenCalled();

    // Should show a Try Again button
    expect(screen.getByText('Try Again')).toBeInTheDocument();

    // Should show step-by-step instructions (fallback for jsdom which has no real userAgent match)
    expect(screen.getByText('To enable your camera:')).toBeInTheDocument();
  });

  it('shows iOS Safari instructions when user agent matches iPhone Safari', async () => {
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      configurable: true,
    });

    const deniedException = new DOMException('Permission denied', 'NotAllowedError');
    vi.mocked(navigator.mediaDevices.getUserMedia).mockRejectedValue(deniedException);

    render(<CameraModule onPhotoCapture={vi.fn()} onError={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('On iPhone (Safari):')).toBeInTheDocument();
    });
  });

  it('shows Android Chrome instructions when user agent matches Android Chrome', async () => {
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
      configurable: true,
    });

    const deniedException = new DOMException('Permission denied', 'NotAllowedError');
    vi.mocked(navigator.mediaDevices.getUserMedia).mockRejectedValue(deniedException);

    render(<CameraModule onPhotoCapture={vi.fn()} onError={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('On Android (Chrome):')).toBeInTheDocument();
    });
  });

  it('re-requests camera access when Try Again is clicked', async () => {
    const deniedException = new DOMException('Permission denied', 'NotAllowedError');
    vi.mocked(navigator.mediaDevices.getUserMedia).mockRejectedValue(deniedException);

    render(<CameraModule onPhotoCapture={vi.fn()} onError={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Try Again')).toBeInTheDocument();
    });

    // Now mock success for the retry
    const mockStream = createMockStream();
    vi.mocked(navigator.mediaDevices.getUserMedia).mockResolvedValue(mockStream);

    fireEvent.click(screen.getByText('Try Again'));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Capture photo' })).toBeInTheDocument();
    });

    // Permission denied UI should be gone
    expect(screen.queryByText('Camera Access Needed')).not.toBeInTheDocument();
  });

  it('calls onError with generic message for non-permission camera errors', async () => {
    const onError = vi.fn();
    vi.mocked(navigator.mediaDevices.getUserMedia).mockRejectedValue(new Error('No camera'));

    render(<CameraModule onPhotoCapture={vi.fn()} onError={onError} />);

    await waitFor(() => {
      expect(onError).toHaveBeenCalledWith(
        'Could not access the camera. Please make sure your device has a camera available.'
      );
    });
  });

  it('captures a photo and calls onPhotoCapture with a valid DishPhoto', async () => {
    const onPhotoCapture = vi.fn();
    const mockStream = createMockStream();
    vi.mocked(navigator.mediaDevices.getUserMedia).mockResolvedValue(mockStream);

    render(<CameraModule onPhotoCapture={onPhotoCapture} onError={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Capture photo' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Capture photo' }));

    await waitFor(() => {
      expect(onPhotoCapture).toHaveBeenCalledTimes(1);
    });

    const photo = onPhotoCapture.mock.calls[0][0];
    // Valid base64 string (no data URL prefix)
    expect(photo.imageData).toBe('/9j/fakebase64data');
    expect(photo.imageData).not.toContain('data:');
    // Valid ISO timestamp
    expect(() => new Date(photo.capturedAt).toISOString()).not.toThrow();
    // Positive dimensions
    expect(photo.dimensions.width).toBe(1920);
    expect(photo.dimensions.height).toBe(1080);
  });

  it('stops the camera stream after capturing a photo', async () => {
    const mockStream = createMockStream();
    const track = (mockStream as unknown as { _track: { stop: ReturnType<typeof vi.fn> } })._track;
    vi.mocked(navigator.mediaDevices.getUserMedia).mockResolvedValue(mockStream);

    render(<CameraModule onPhotoCapture={vi.fn()} onError={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Capture photo' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Capture photo' }));

    await waitFor(() => {
      expect(track.stop).toHaveBeenCalled();
    });
  });

  it('applies minimum zoom after camera stream is acquired on mobile', async () => {
    const mockStream = createMockStream({ zoomCapabilities: { min: 1, max: 10 } });
    vi.mocked(navigator.mediaDevices.getUserMedia).mockResolvedValue(mockStream);

    render(<CameraModule onPhotoCapture={vi.fn()} onError={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Capture photo' })).toBeInTheDocument();
    });

    const applyConstraints = (mockStream as unknown as { _applyConstraints: ReturnType<typeof vi.fn> })._applyConstraints;
    expect(applyConstraints).toHaveBeenCalledWith({ advanced: [{ zoom: 1 }] });
  });
});

describe('applyMinimumZoom', () => {
  it('applies minimum zoom when track supports zoom capabilities', async () => {
    const applyConstraints = vi.fn().mockResolvedValue(undefined);
    const track = {
      getCapabilities: () => ({ zoom: { min: 1, max: 10 } }),
      applyConstraints,
    };
    const stream = {
      getVideoTracks: () => [track],
    } as unknown as MediaStream;

    await applyMinimumZoom(stream);

    expect(applyConstraints).toHaveBeenCalledWith({ advanced: [{ zoom: 1 }] });
  });

  it('does nothing when zoom is not in track capabilities', async () => {
    const applyConstraints = vi.fn();
    const track = {
      getCapabilities: () => ({ width: { min: 640, max: 1920 } }),
      applyConstraints,
    };
    const stream = {
      getVideoTracks: () => [track],
    } as unknown as MediaStream;

    await applyMinimumZoom(stream);

    expect(applyConstraints).not.toHaveBeenCalled();
  });

  it('does not throw when applyConstraints rejects', async () => {
    const track = {
      getCapabilities: () => ({ zoom: { min: 1, max: 5 } }),
      applyConstraints: vi.fn().mockRejectedValue(new Error('Constraint error')),
    };
    const stream = {
      getVideoTracks: () => [track],
    } as unknown as MediaStream;

    await expect(applyMinimumZoom(stream)).resolves.toBeUndefined();
  });

  it('does not throw when stream has no video tracks', async () => {
    const stream = {
      getVideoTracks: () => [],
    } as unknown as MediaStream;

    await expect(applyMinimumZoom(stream)).resolves.toBeUndefined();
  });

  it('does not throw when getCapabilities is not available on track', async () => {
    const track = {
      applyConstraints: vi.fn(),
      // getCapabilities intentionally omitted
    };
    const stream = {
      getVideoTracks: () => [track],
    } as unknown as MediaStream;

    await expect(applyMinimumZoom(stream)).resolves.toBeUndefined();
  });
});
