import { useEffect, useRef } from 'react';

interface RestyledOverlayProps {
  stream: MediaStream | null;
  visible: boolean;
}

export default function RestyledOverlay({ stream, visible }: RestyledOverlayProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !stream) return;

    video.srcObject = stream;
    video.play().catch(() => {});

    return () => { video.srcObject = null; };
  }, [stream]);

  if (!visible) return null;

  return (
    <video
      ref={videoRef}
      className="restyled-overlay"
      autoPlay
      muted
      playsInline
    />
  );
}
