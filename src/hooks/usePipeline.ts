import { useState, useCallback } from 'react';

export type PipelinePhase = 'idle' | 'processing' | 'ready' | 'error';

interface PipelineOutputs {
  generated_glb?: string;
  animated_glb?: string;
  parts_glb?: string;
  urdf?: string;
}

interface PipelineResult {
  phase: PipelinePhase;
  glbUrl: string | null;
  urdfUrl: string | null;
  labels: Record<string, unknown>;
  error: string | null;
  droppedImagePreview: string | null;
  steps: string[];
  startPipeline: (file: File) => Promise<void>;
  reset: () => void;
}

/**
 * Route a GCS URL through our backend proxy to bypass CORS.
 */
function proxyUrl(url: string, ext = ''): string {
  if (!url || !url.startsWith('http')) return url;
  const route = ext === '.glb' ? '/api/proxy.glb' : '/api/proxy-file';
  return `${route}?url=${encodeURIComponent(url)}`;
}

/**
 * Hook managing the full orio-hack pipeline lifecycle.
 *
 * States: idle → processing → ready → error
 *
 * Calls POST /api/pipeline/start with image FormData,
 * then stores the resulting GLB, URDF, and label data.
 */
export function usePipeline(): PipelineResult {
  const [phase, setPhase] = useState<PipelinePhase>('idle');
  const [glbUrl, setGlbUrl] = useState<string | null>(null);
  const [urdfUrl, setUrdfUrl] = useState<string | null>(null);
  const [labels, setLabels] = useState<Record<string, unknown>>({});
  const [error, setError] = useState<string | null>(null);
  const [droppedImagePreview, setDroppedImagePreview] = useState<string | null>(null);
  const [steps, setSteps] = useState<string[]>([]);

  const startPipeline = useCallback(async (file: File) => {
    // Generate image preview
    const reader = new FileReader();
    reader.onload = (e) => setDroppedImagePreview(e.target?.result as string);
    reader.readAsDataURL(file);

    setPhase('processing');
    setError(null);
    setLabels({});
    setSteps([]);
    setGlbUrl(null);
    setUrdfUrl(null);

    try {
      const formData = new FormData();
      formData.append('image', file);

      const res = await fetch('/api/pipeline/start', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Pipeline failed');
      }

      const outputs: PipelineOutputs = data.outputs || {};
      const animatedGlbUrl = outputs.animated_glb;
      const urdf = outputs.urdf;

      if (data.steps) setSteps(data.steps);
      if (data.labels) setLabels(data.labels);

      if (!animatedGlbUrl) {
        throw new Error('No animated GLB in pipeline output');
      }

      // Proxy GCS URLs to bypass CORS
      setGlbUrl(proxyUrl(animatedGlbUrl, '.glb'));
      if (urdf) setUrdfUrl(urdf);

      setPhase('ready');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Something went wrong';
      console.error('Pipeline error:', err);
      setPhase('error');
      setError(message);
    }
  }, []);

  const reset = useCallback(() => {
    setPhase('idle');
    setGlbUrl(null);
    setUrdfUrl(null);
    setLabels({});
    setError(null);
    setDroppedImagePreview(null);
    setSteps([]);
  }, []);

  return {
    phase,
    glbUrl,
    urdfUrl,
    labels,
    error,
    droppedImagePreview,
    steps,
    startPipeline,
    reset,
  };
}
