import { useState, useCallback } from 'react';

export interface AnimationSuggestion {
  id: string;
  label: string;
  emoji: string;
  description: string;
  joints: Record<string, number>;
}

interface SuggestionsResult {
  suggestions: AnimationSuggestion[];
  isLoading: boolean;
  fetchSuggestions: (
    urdfUrl: string,
    labels?: Record<string, unknown>,
    canvasScreenshotBase64?: string | null,
  ) => Promise<void>;
}

/**
 * Hook that calls POST /api/suggest-animations to get
 * AI-generated animation suggestions from Gemini 2.5 Pro.
 */
export function useSuggestions(): SuggestionsResult {
  const [suggestions, setSuggestions] = useState<AnimationSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchSuggestions = useCallback(
    async (
      urdfUrl: string,
      labels?: Record<string, unknown>,
      canvasScreenshotBase64?: string | null,
    ) => {
      setIsLoading(true);
      setSuggestions([]);

      try {
        const requestBody: Record<string, unknown> = { urdf_url: urdfUrl };
        if (canvasScreenshotBase64) {
          requestBody.model_image_base64 = canvasScreenshotBase64;
        }
        if (labels && Object.keys(labels).length > 0) {
          requestBody.labels = labels;
        }

        const res = await fetch('/api/suggest-animations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
        });

        if (res.ok) {
          const data = await res.json();
          if (data.suggestions?.length > 0) {
            setSuggestions(data.suggestions);
          }
        } else {
          console.error('Suggestion fetch failed:', res.status);
        }
      } catch (err) {
        console.error('Suggestion fetch error:', err);
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  return { suggestions, isLoading, fetchSuggestions };
}
