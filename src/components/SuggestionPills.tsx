import type { AnimationSuggestion } from '../hooks/useSuggestions';

interface SuggestionPillsProps {
  suggestions: AnimationSuggestion[];
  onSelect: (suggestion: AnimationSuggestion) => void;
  isLoading: boolean;
  activeSuggestionId: string | null;
  onReset: () => void;
  isPlaying: boolean;
  pipelinePhase?: string;
}

/**
 * Animated pill buttons for AI-generated animation suggestions.
 * Renders in the right sidebar panel.
 */
export default function SuggestionPills({
  suggestions,
  onSelect,
  isLoading,
  activeSuggestionId,
  onReset,
  isPlaying,
  pipelinePhase = 'idle',
}: SuggestionPillsProps) {
  if (isLoading) {
    return (
      <div className="suggestion-pills">
        <div className="pills-header">
          <h3>✨ Animations</h3>
          <span className="pills-status loading">Generating…</span>
        </div>
        <div className="pills-list">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="pill skeleton">
              <span className="pill-emoji">⏳</span>
              <span className="pill-text">Loading…</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!suggestions || suggestions.length === 0) {
    const isReady = pipelinePhase === 'ready';
    return (
      <div className="suggestion-pills">
        <div className="pills-header">
          <h3>🎬 Animations</h3>
        </div>
        <p className="pills-empty">
          {isReady
            ? 'Model loaded! Animation suggestions will appear here once the AI finishes analyzing.'
            : 'Drop a PNG image on the canvas to generate a 3D model with animation suggestions.'}
        </p>
      </div>
    );
  }

  return (
    <div className="suggestion-pills">
      <div className="pills-header">
        <h3>🎬 Animations</h3>
        {isPlaying && <span className="pills-status playing">▶ Playing</span>}
      </div>
      <div className="pills-list">
        {suggestions.map((s) => (
          <button
            key={s.id}
            className={`pill ${activeSuggestionId === s.id ? 'active' : ''}`}
            onClick={() => onSelect(s)}
            disabled={isPlaying}
            title={s.description}
          >
            <span className="pill-emoji">{s.emoji}</span>
            <div className="pill-content">
              <span className="pill-label">{s.label}</span>
              <span className="pill-desc">{s.description}</span>
            </div>
          </button>
        ))}
      </div>
      <button
        className="pill-reset"
        onClick={onReset}
        disabled={isPlaying || !activeSuggestionId}
      >
        ↺ Reset All Joints
      </button>
    </div>
  );
}
