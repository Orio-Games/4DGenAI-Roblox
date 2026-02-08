import { useState, useRef } from 'react';

interface StyleControlsProps {
  onPromptChange: (prompt: string) => void;
  onImageChange: (source: File | string) => void;
  aiViewEnabled: boolean;
  onToggleAiView: () => void;
}

const STYLE_PRESETS = [
  { label: '🎮 Cyberpunk', prompt: 'Cyberpunk neon city, futuristic, glowing lights, rain-slicked streets' },
  { label: '🌸 Ghibli', prompt: 'Studio Ghibli anime style, soft watercolor, whimsical, Miyazaki' },
  { label: '🎨 Watercolor', prompt: 'Watercolor painting, soft edges, flowing colors, artistic' },
  { label: '👾 Pixel Art', prompt: 'Retro pixel art style, 16-bit, vibrant colors, arcade game' },
  { label: '🏰 Fantasy', prompt: 'High fantasy RPG world, magical, medieval, epic landscape' },
  { label: '🌙 Dark Souls', prompt: 'Dark Souls gothic atmosphere, dark fantasy, ominous, moody lighting' },
  { label: '🌊 Underwater', prompt: 'Deep underwater scene, bioluminescent, coral reef, ocean blue' },
  { label: '🚀 Sci-Fi', prompt: 'Science fiction, alien planet, futuristic technology, space' },
];

export default function StyleControls({
  onPromptChange,
  onImageChange,
  aiViewEnabled,
  onToggleAiView,
}: StyleControlsProps) {
  const [customPrompt, setCustomPrompt] = useState('');
  const [activePreset, setActivePreset] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (customPrompt.trim()) {
      setActivePreset(null);
      onPromptChange(customPrompt.trim());
    }
  };

  const handlePresetClick = (index: number) => {
    setActivePreset(index);
    setCustomPrompt(STYLE_PRESETS[index].prompt);
    onPromptChange(STYLE_PRESETS[index].prompt);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onImageChange(file);
  };

  return (
    <div className="style-controls">
      <div className="controls-header">
        <h3>🎨 Restyling</h3>
        <button
          className={`toggle-btn ${aiViewEnabled ? 'active' : ''}`}
          onClick={onToggleAiView}
          title={aiViewEnabled ? 'Disconnect AI View' : 'Connect AI View'}
        >
          {aiViewEnabled ? '👁 AI View' : '🎮 Original'}
        </button>
      </div>

      <form onSubmit={handleSubmit} className="prompt-form">
        <input
          type="text"
          value={customPrompt}
          onChange={(e) => setCustomPrompt(e.target.value)}
          placeholder="Describe your style…"
          className="prompt-input"
          disabled={!aiViewEnabled}
        />
        <button type="submit" className="prompt-submit" disabled={!aiViewEnabled}>
          Apply
        </button>
      </form>

      <div className="presets-grid">
        {STYLE_PRESETS.map((preset, i) => (
          <button
            key={i}
            className={`preset-btn ${activePreset === i ? 'active' : ''}`}
            onClick={() => handlePresetClick(i)}
            disabled={!aiViewEnabled}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="image-ref">
        <button
          className="ref-btn"
          onClick={() => fileInputRef.current?.click()}
          disabled={!aiViewEnabled}
        >
          📷 Style Reference Image
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          style={{ display: 'none' }}
        />
      </div>
    </div>
  );
}
