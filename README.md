# 🎮 4D Game Development Unleashed

**An Open-Source take on ROBLOX's 4D GenAI latest release.**

Drop an image → Get a rigged 3D model → Animate it with AI suggestions — all in your browser.

![Main Application View](docs/screenshot_main.png)

---

## ✨ Features

| Feature                         | Description                                                                                  |
| ------------------------------- | -------------------------------------------------------------------------------------------- |
| **🖼️ Image → 3D Pipeline**      | Drop any image to generate a fully rigged 3D model via Rodin + BANG + Pixtral + Particulate  |
| **🤖 AI Animation Suggestions** | Gemini 2.5 Pro analyzes the model and suggests context-aware animations                      |
| **🎬 One-Click Animation**      | Click a suggestion pill to play smooth joint animations in real-time                         |
| **🌍 BabylonJS 3D Scene**       | Explorable 3D environment with character movement (WASD), camera orbit, and dynamic lighting |
| **🎨 AI Restyling**             | Optional real-time visual restyling via Decart AI WebRTC stream                              |

![Pipeline Progress Bar](docs/screenshot_pipeline.png)

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  Frontend (Vite + React + BabylonJS)                        │
│  ┌──────────┐  ┌──────────────┐  ┌─────────────────────┐   │
│  │ App.tsx   │→ │ usePipeline  │→ │ POST /api/pipeline/ │──┐│
│  └──────────┘  └──────────────┘  └─────────────────────┘  ││
│       ↓                                                    ││
│  ┌──────────────┐  ┌──────────────────┐                   ││
│  │ BabylonScene │← │ useAnimationEngine│                   ││
│  │ (loads GLB)  │  │ (plays joints)    │                   ││
│  └──────────────┘  └──────────────────┘                   ││
│       ↑                    ↑                               ││
│  ┌──────────────┐  ┌──────────────┐                       ││
│  │useUrdfParser │  │SuggestionPills│                       ││
│  └──────────────┘  └──────────────┘                       ││
└───────────────────────────────────────────────────────────┘│
                                                             │
┌─────────────────────────────────────────────────────────────┐
│  Backend (Flask — orio-hack-ref/)                      ←───┘
│  ┌────────┐  ┌──────┐  ┌─────────┐  ┌─────────────┐       │
│  │ Rodin  │→ │ BANG │→ │ Pixtral │→ │ Particulate │       │
│  │ (3D)   │  │(split)│  │ (label) │  │ (articulate)│       │
│  └────────┘  └──────┘  └─────────┘  └─────────────┘       │
│  → Gemini 2.5 Pro (animation suggestions)                   │
└─────────────────────────────────────────────────────────────┘
```

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** ≥ 18 and **npm** ≥ 9
- **Python** ≥ 3.9 (for the pipeline backend)
- **Google Cloud SDK** (`gcloud`) — for Particulate VM access
- API keys: **Rodin**, **Mistral AI** (see `.env.example`)

### 1. Clone & Install

```bash
git clone <repo-url> && cd deep-celestial
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` and add your keys:

```env
# Frontend (optional — enables Decart AI restyling)
VITE_DECART_API_KEY=your_decart_key

# Backend (required for 3D pipeline)
RODIN_API_KEY=your_rodin_key
MISTRAL_API_KEY=your_mistral_key
```

### 3. Start the Pipeline Backend

```bash
cd orio-hack-ref
pip install -r requirements.txt
cp ../.env .env          # or create one with RODIN_API_KEY + MISTRAL_API_KEY
python server.py         # starts on http://localhost:5050
```

### 4. Start the Frontend

```bash
# In the project root (not orio-hack-ref/)
npm run dev              # starts on http://localhost:5173
```

The Vite dev server automatically proxies `/api/*` requests to the Flask backend on port 5050.

### 5. Use It

1. Open http://localhost:5173 in your browser
2. Drag & drop any image onto the 3D canvas
3. Watch the progress bar — the pipeline takes **5–10 minutes** depending on GPU
4. When complete, the generated model loads in the scene and animation suggestions appear in the right sidebar
5. Click any suggestion pill to play the animation

---

## 📁 Project Structure

```
deep-celestial/
├── docs/                      # Screenshots for README
├── public/
│   └── orio-logo.png          # App logo
├── src/
│   ├── components/
│   │   ├── BabylonScene.tsx    # 3D scene + GLB loader
│   │   ├── ConnectionStatus.tsx
│   │   ├── RestyledOverlay.tsx # Decart AI video overlay
│   │   ├── StyleControls.tsx   # Restyling presets
│   │   └── SuggestionPills.tsx # Animation suggestion pills
│   ├── hooks/
│   │   ├── useAnimationEngine.ts  # Joint animation playback
│   │   ├── useCanvasCapture.ts    # Canvas → MediaStream
│   │   ├── useDecartStream.ts     # WebRTC AI restyling
│   │   ├── usePipeline.ts         # Image → 3D pipeline
│   │   ├── useSuggestions.ts      # AI animation suggestions
│   │   └── useUrdfParser.ts       # URDF joint/link parser
│   ├── App.css                # Global styles
│   ├── App.tsx                # Main app (wiring)
│   └── main.tsx               # React entry point
├── orio-hack-ref/             # Flask pipeline backend
│   ├── server.py              # Main server (pipeline endpoints)
│   ├── semantic_labeler.py    # Pixtral labeling logic
│   ├── label_script.py        # GLB labeling wrapper
│   ├── vm_particulate.py      # GCP VM helper for Particulate
│   ├── requirements.txt       # Python dependencies
│   └── viewer-app/            # Original viewer (reference only)
├── .env.example               # API key template
├── index.html                 # HTML entry point
├── package.json               # Node dependencies
├── vite.config.ts             # Vite config (includes API proxy)
└── tsconfig*.json             # TypeScript configuration
```

---

## 🖥️ GPU VM Setup (Particulate)

The Particulate articulation step runs on a **GCP VM with an NVIDIA A100 80GB GPU**.

### VM Details

| Property            | Value            |
| ------------------- | ---------------- |
| **VM Name**         | `orio-hack-80gb` |
| **Zone**            | `us-central1-c`  |
| **GPU**             | NVIDIA A100 80GB |
| **Particulate Dir** | `~/particulate`  |
| **Default Points**  | 102,400          |

### Setting Up the VM

1. **Create the VM** (if not already running):

   ```bash
   gcloud compute instances create orio-hack-80gb \
     --zone=us-central1-c \
     --machine-type=a2-highgpu-1g \
     --accelerator=type=nvidia-tesla-a100,count=1 \
     --boot-disk-size=200GB \
     --image-family=pytorch-latest-gpu \
     --image-project=deeplearning-platform-release \
     --maintenance-policy=TERMINATE
   ```

2. **SSH into the VM** and install Particulate:

   ```bash
   gcloud compute ssh orio-hack-80gb --zone=us-central1-c

   # On the VM:
   cd ~
   git clone <particulate-repo> particulate
   cd particulate
   pip install -r requirements.txt
   ```

3. **Verify GPU access**:

   ```bash
   nvidia-smi  # Should show A100 80GB
   ```

4. **Auth** — Ensure your local machine has `gcloud` authenticated:
   ```bash
   gcloud auth login
   gcloud config set project <your-project-id>
   ```

The pipeline server (`server.py`) uses `gcloud compute scp` and `gcloud compute ssh` to communicate with the VM automatically.

---

## 🔌 API Endpoints (Backend)

| Endpoint                  | Method | Description                                                                                             |
| ------------------------- | ------ | ------------------------------------------------------------------------------------------------------- |
| `/api/pipeline/start`     | `POST` | Upload an image, run the full pipeline (Rodin → BANG → Pixtral → Particulate). Returns GLB + URDF URLs. |
| `/api/suggest-animations` | `POST` | Given a URDF URL, labels, and optional screenshot, returns Gemini-generated animation suggestions.      |

### `/api/pipeline/start`

**Request:** `multipart/form-data` with `image` field (PNG/JPG/WebP)

**Response:**

```json
{
  "glb_url": "https://storage.googleapis.com/.../model.glb",
  "urdf_url": "https://storage.googleapis.com/.../model.urdf",
  "labels": {"part_0": "left_arm", "part_1": "right_leg", ...},
  "phase": "Rodin → BANG → Pixtral → Particulate"
}
```

### `/api/suggest-animations`

**Request:** JSON body

```json
{
  "urdf_url": "https://...",
  "labels": {...},
  "screenshot": "<base64 PNG>"
}
```

**Response:**

```json
{
  "suggestions": [
    {
      "id": "wave",
      "label": "Wave Hello",
      "emoji": "👋",
      "description": "Character waves right arm",
      "joints": { "right_shoulder": 45, "right_elbow": -30 }
    }
  ]
}
```

---

## 🛠️ Development

### Commands

| Command           | Description                         |
| ----------------- | ----------------------------------- |
| `npm run dev`     | Start Vite dev server with HMR      |
| `npm run build`   | TypeScript check + production build |
| `npm run lint`    | Run ESLint                          |
| `npm run preview` | Preview production build locally    |

### Tech Stack

| Layer                 | Technology                   |
| --------------------- | ---------------------------- |
| **Frontend**          | React 19, TypeScript, Vite 7 |
| **3D Engine**         | Babylon.js 8.50              |
| **AI Restyling**      | Decart AI SDK (WebRTC)       |
| **Backend**           | Flask (Python 3.9+)          |
| **3D Generation**     | Hyper3D Rodin API            |
| **Mesh Splitting**    | BANG (Hyper3D)               |
| **Semantic Labeling** | Mistral Pixtral              |
| **Articulation**      | Particulate (GCP VM)         |
| **Animation AI**      | Gemini 2.5 Pro               |

---

## 🔑 Required API Keys

| Key                   | Where to Get It                          | Used For                              |
| --------------------- | ---------------------------------------- | ------------------------------------- |
| `RODIN_API_KEY`       | [Hyper3D](https://hyper3d.ai)            | 3D model generation from images       |
| `MISTRAL_API_KEY`     | [Mistral AI](https://console.mistral.ai) | Pixtral semantic labeling of 3D parts |
| `VITE_DECART_API_KEY` | [Decart AI](https://platform.decart.ai)  | Optional: real-time visual restyling  |

---

## 📜 License

Open-source. See [LICENSE](LICENSE) for details.

---

<p align="center">
  Built by <a href="https://orio.games"><strong>Orio</strong></a> • 
  <a href="https://orio.games">www.orio.games</a>
</p>
