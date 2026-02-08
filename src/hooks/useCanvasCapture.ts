import { useEffect, useState, type RefObject } from 'react';

const TARGET_FPS = 25;

/**
 * Captures a <canvas> element as a live MediaStream at the Decart model's
 * native frame rate (25 FPS). This stream is identical in shape to what
 * getUserMedia() returns and can be piped directly into WebRTC.
 */
export function useCanvasCapture(
  canvasRef: RefObject<HTMLCanvasElement | null>
) {
  const [stream, setStream] = useState<MediaStream | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // captureStream() returns a MediaStream with a single video track
    const capturedStream = canvas.captureStream(TARGET_FPS);
    setStream(capturedStream);

    return () => {
      capturedStream.getTracks().forEach((track) => track.stop());
      setStream(null);
    };
  }, [canvasRef]);

  return stream;
}
