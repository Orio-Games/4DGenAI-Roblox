import { useRef, useState, useCallback, useEffect } from "react";
import { Scene } from "@babylonjs/core";
import BabylonScene from "./components/BabylonScene";
import RestyledOverlay from "./components/RestyledOverlay";
import StyleControls from "./components/StyleControls";
import SuggestionPills from "./components/SuggestionPills";

import ConnectionStatus from "./components/ConnectionStatus";
import { useCanvasCapture } from "./hooks/useCanvasCapture";
import { useDecartStream } from "./hooks/useDecartStream";
import { usePipeline } from "./hooks/usePipeline";
import { useUrdfParser } from "./hooks/useUrdfParser";
import { useAnimationEngine } from "./hooks/useAnimationEngine";
import { useSuggestions } from "./hooks/useSuggestions";
import type { AnimationSuggestion } from "./hooks/useSuggestions";
import "./App.css";

const DECART_API_KEY = import.meta.env.VITE_DECART_API_KEY || "";
const DEFAULT_PROMPT = "Fantasy RPG world, magical atmosphere, epic landscape";

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<Scene | null>(null);
  const [aiViewEnabled, setAiViewEnabled] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [activeSuggestionId, setActiveSuggestionId] = useState<string | null>(
    null,
  );

  // Canvas capture for AI restyling
  const canvasStream = useCanvasCapture(canvasRef);

  // AI restyling stream
  const {
    restyledStream,
    connectionState,
    setPrompt,
    setImage,
    disconnect,
    error: streamError,
  } = useDecartStream(canvasStream, DECART_API_KEY, DEFAULT_PROMPT, aiViewEnabled);

  // Pipeline (orio-hack integration)
  const pipeline = usePipeline();

  // URDF parsing
  const { joints, parseUrdf } = useUrdfParser();

  // Animation engine
  const { play, reset, isPlaying } = useAnimationEngine(sceneRef);

  // AI animation suggestions
  const {
    suggestions,
    isLoading: suggestionsLoading,
    fetchSuggestions,
  } = useSuggestions();

  // ── Scene Ready ──────────────────────────
  const handleSceneReady = useCallback(
    (scene: Scene) => {
      sceneRef.current = scene;

      // If pipeline already has results, fetch suggestions
      if (pipeline.phase === "ready" && pipeline.urdfUrl) {
        // Delayed to let model render first
        setTimeout(async () => {
          const { joints: parsedJoints } = await parseUrdf(pipeline.urdfUrl!);

          // Capture canvas screenshot for Gemini
          let screenshot: string | null = null;
          try {
            const canvas = canvasRef.current;
            if (canvas) {
              screenshot = canvas.toDataURL("image/png").split(",")[1];
            }
          } catch {
            /* ignore */
          }

          if (parsedJoints.length > 0) {
            fetchSuggestions(pipeline.urdfUrl!, pipeline.labels, screenshot);
          }
        }, 2000);
      }
    },
    [pipeline.phase, pipeline.urdfUrl, pipeline.labels, parseUrdf, fetchSuggestions],
  );

  // ── AI View Toggle ──────────────────────────
  const handleToggleAiView = useCallback(() => {
    setAiViewEnabled((prev) => {
      if (prev) disconnect();
      return !prev;
    });
  }, [disconnect]);

  // ── Drag & Drop ──────────────────────────
  // We use window-level listeners because BabylonJS canvas can swallow events
  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer?.types.includes('Files')) {
        setIsDragOver(true);
      }
    };
    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
    };
    const onDragLeave = (e: DragEvent) => {
      // Only hide when leaving the window entirely
      if (e.relatedTarget === null) {
        setIsDragOver(false);
      }
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(false);

      const files = Array.from(e.dataTransfer?.files || []);
      const imageFiles = files.filter((f) => f.type.startsWith('image/'));

      if (imageFiles.length === 0 && files.length > 0) {
        alert('Only image files are accepted. Please drop a PNG, JPG, or WebP image.');
        return;
      }

      if (imageFiles.length > 0) {
        const file = imageFiles[0];
        console.log(
          `[Drop] Image file received: ${file.name} (${(file.size / 1024).toFixed(1)} KB)`,
        );

        // Start the pipeline
        setActiveSuggestionId(null);
        pipeline.startPipeline(file);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);

    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [pipeline]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Pipeline Ready → Fetch Suggestions ──────────────────────────
  // This effect runs when the pipeline transitions to 'ready'
  const prevPhaseRef = useRef(pipeline.phase);
  if (prevPhaseRef.current !== "ready" && pipeline.phase === "ready" && pipeline.urdfUrl) {
    prevPhaseRef.current = pipeline.phase;
    // Kick off suggestion fetch after a delay for model rendering
    setTimeout(async () => {
      const { joints: parsedJoints } = await parseUrdf(pipeline.urdfUrl!);

      let screenshot: string | null = null;
      try {
        const canvas = canvasRef.current;
        if (canvas) {
          screenshot = canvas.toDataURL("image/png").split(",")[1];
        }
      } catch {
        /* ignore */
      }

      if (parsedJoints.length > 0) {
        fetchSuggestions(pipeline.urdfUrl!, pipeline.labels, screenshot);
      }
    }, 2500);
  }
  if (pipeline.phase !== "ready") {
    prevPhaseRef.current = pipeline.phase;
  }

  // ── Suggestion Selection ──────────────────────────
  const handleSelectSuggestion = useCallback(
    (suggestion: AnimationSuggestion) => {
      if (isPlaying) return;
      setActiveSuggestionId(suggestion.id);
      play(suggestion.joints, joints, 1.5);
    },
    [isPlaying, play, joints],
  );

  const handleResetJoints = useCallback(() => {
    reset(joints);
    setActiveSuggestionId(null);
  }, [reset, joints]);

  return (
    <div className="app-root">
      <header className="app-header">
        <div className="header-left">
          <a
            href="https://orio.games"
            target="_blank"
            rel="noopener noreferrer"
            className="logo-link"
          >
            <img src="/orio-logo.png" alt="Orio" className="app-logo" />
          </a>
          <div className="header-text">
            <h1 className="app-title">4D Game Development Unleashed</h1>
            <span className="app-subtitle">
              An Open-Source take on ROBLOX's 4D GenAI latest release.
            </span>
          </div>
        </div>
        <div className="header-right">
          <a
            href="https://orio.games"
            target="_blank"
            rel="noopener noreferrer"
            className="header-center-link"
          >
            www.orio.games
          </a>
          {aiViewEnabled && (
            <ConnectionStatus state={connectionState} error={streamError} />
          )}
        </div>
      </header>

      {/* Non-blocking pipeline progress bar */}
      {pipeline.phase === "processing" && (
        <div className="pipeline-bar">
          <div className="pipeline-bar-inner">
            <div className="pipeline-bar-progress" />
            <div className="pipeline-bar-content">
              {pipeline.droppedImagePreview && (
                <img
                  src={pipeline.droppedImagePreview}
                  alt="Input"
                  className="pipeline-bar-thumb"
                />
              )}
              <span className="pipeline-bar-text">
                🔄 Generating 3D model…
              </span>
              <span className="pipeline-bar-time">
                ⏱️ This takes 5–10 minutes depending on GPU instance.
              </span>
            </div>
          </div>
        </div>
      )}

      {pipeline.phase === "error" && (
        <div className="pipeline-bar error">
          <div className="pipeline-bar-inner">
            <div className="pipeline-bar-content">
              <span className="pipeline-bar-text">
                ❌ Pipeline failed: {pipeline.error}
              </span>
              <button className="pipeline-bar-retry" onClick={pipeline.reset}>
                🔄 Retry
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="game-area">
        <div
          className="canvas-container"
        >
          <canvas
            ref={canvasRef}
            id="renderCanvas"
            className="render-canvas"
            tabIndex={0}
          />

          <RestyledOverlay
            stream={restyledStream}
            visible={aiViewEnabled && restyledStream !== null}
          />



          {/* Drop zone overlay — covers entire viewport */}
          {isDragOver && (
            <div className="drop-zone-fullscreen">
              <div className="drop-zone-content">
                <span className="drop-zone-icon">📦</span>
                <span className="drop-zone-text">Drop image file here</span>
              </div>
            </div>
          )}

          {!DECART_API_KEY && pipeline.phase === "idle" && (
            <div className="api-key-notice">
              <div className="notice-card">
                <h3>🔑 Decart API Key Required</h3>
                <p>
                  Add <code>VITE_DECART_API_KEY=your_key</code> to{" "}
                  <code>.env</code> to enable real-time AI restyling.
                </p>
                <p className="notice-sub">
                  Get your key at{" "}
                  <a
                    href="https://platform.decart.ai"
                    target="_blank"
                    rel="noopener"
                  >
                    platform.decart.ai
                  </a>
                </p>
              </div>
            </div>
          )}

          <div className="controls-hint">
            <span>WASD to move</span>
            <span>Mouse to orbit</span>
            <span>Scroll to zoom</span>
            <span>Drop PNG to import</span>
          </div>
        </div>

        <aside className="side-panel">
          <StyleControls
            onPromptChange={setPrompt}
            onImageChange={setImage}
            aiViewEnabled={aiViewEnabled}
            onToggleAiView={handleToggleAiView}
          />
          <div className="panel-divider" />
          <SuggestionPills
            suggestions={suggestions}
            onSelect={handleSelectSuggestion}
            isLoading={suggestionsLoading}
            activeSuggestionId={activeSuggestionId}
            onReset={handleResetJoints}
            isPlaying={isPlaying}
          />
        </aside>
      </main>

      <BabylonScene
        canvasRef={canvasRef}
        glbUrl={pipeline.glbUrl ?? undefined}
        onSceneReady={handleSceneReady}
      />
    </div>
  );
}

export default App;
