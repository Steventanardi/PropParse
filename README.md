<p align="center">
  <img src="https://img.shields.io/badge/Status-MVP-blueviolet?style=for-the-badge" alt="Status: MVP" />
  <img src="https://img.shields.io/badge/Platform-Windows-blue?style=for-the-badge&logo=windows" alt="Platform: Windows" />
  <img src="https://img.shields.io/badge/Offline-100%25-green?style=for-the-badge&logo=lock" alt="100% Offline" />
  <img src="https://img.shields.io/badge/License-MIT-orange?style=for-the-badge" alt="License: MIT" />
</p>

<h1 align="center">🏠 PropParse Lite</h1>

<p align="center">
  <strong>Offline AI-Powered WhatsApp Property Parser</strong><br/>
  Extract structured property data from unstructured WhatsApp messages — fully offline, zero setup.
</p>

---

## 🎯 What It Does

PropParse Lite takes messy WhatsApp property listing messages like this:

```
Dijual rumah di BSD
LT 120 / LB 90
3 KT, 2 KM
Harga 1.5M nego
Hub 08123456789
```

And instantly extracts structured data:

| Location | Type | LT | LB | BR | BA | Price | Contact | Notes |
|----------|------|----|----|----|----|----|---------|-------|
| BSD | House | 120 | 90 | 3 | 2 | 1.5M | 08123456789 | nego |

**No internet required. No API keys. No data leaves your device.**

---

## ✨ Features

- 🧠 **Hybrid AI + Regex Parsing** — Regex handles deterministic fields; LLM handles semantic understanding
- 🔒 **100% Offline** — All processing happens locally on your device
- 🌏 **English + Indonesian** — Supports both `3 BR` and `3 KT` (Kamar Tidur) formats
- ⚡ **Blazing Fast** — Regex-only mode parses in <5ms; hybrid mode in <2 seconds
- 📤 **Export to CSV/JSON** — One-click export to spreadsheet or structured data
- 📋 **Paste, Upload, or Drag & Drop** — Multiple input methods
- 🎨 **Premium Dark UI** — Glassmorphism design with micro-animations

---

## 📐 Architecture

```
Raw WhatsApp Text
       ↓
┌──────────────────┐
│  Regex Engine    │ → Phone, Price, LT/LB, BR/BA, Type, Notes
└──────┬───────────┘
       ↓
┌──────────────────┐
│  LLM Parser      │ → Location, Property Type (semantic)
│  (Qwen2.5-0.5B)  │   via llama-server (OpenAI-compatible API)
└──────┬───────────┘
       ↓
┌──────────────────┐
│  Validator       │ → Cross-check regex vs LLM, normalize, merge
└──────┬───────────┘
       ↓
  Structured JSON / Table / CSV
```

**Fallback**: When LLM is unavailable, the app runs in **Regex-Only mode** — still extracts 8 out of 9 fields accurately.

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [Rust](https://www.rust-lang.org/tools/install) (v1.70+)
- [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) with "Desktop development with C++" workload

### 1. Clone & Install

```bash
git clone https://github.com/<your-username>/PropParse.git
cd PropParse
npm install
```

### 2. Run in Development Mode

```bash
npm run tauri dev
```

This compiles the Rust backend and opens the desktop app. On the first run, compilation takes 2–5 minutes.

### 3. (Optional) Enable AI Mode

Download the LLM model and llama-server binary:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\download-model.ps1
```

This downloads:
- **Qwen2.5-0.5B-Instruct** (Q4_K_M quantization, ~400MB)
- **llama-server.exe** from llama.cpp (~50MB)

After downloading, restart the app — it auto-detects and starts the LLM server.

---

## 📊 Extracted Fields

| Field | Regex | LLM | Example |
|-------|:-----:|:---:|---------|
| 📍 Location | — | ✅ | BSD, Serpong, Sudirman |
| 🏠 Property Type | ✅ | ✅ | House, Apartment, Land |
| 📐 Land Size (LT) | ✅ | ✅ | 120 m² |
| 🏢 Building Size (LB) | ✅ | ✅ | 90 m² |
| 🛏️ Bedrooms | ✅ | ✅ | 3 |
| 🚿 Bathrooms | ✅ | ✅ | 2 |
| 💰 Price | ✅ | ✅ | 1.5M, 500jt, Rp 2.000.000.000 |
| 📞 Contact | ✅ | ✅ | 08123456789 |
| 📝 Notes | ✅ | ✅ | nego, furnished, SHM, BU |

---

## 🏗️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Desktop Shell | [Tauri 2.0](https://tauri.app/) (Rust) |
| Frontend | Vanilla HTML/CSS/JS |
| LLM Runtime | [llama.cpp](https://github.com/ggml-org/llama.cpp) (llama-server) |
| AI Model | [Qwen2.5-0.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF) (GGUF Q4_K_M) |
| Fonts | Inter, JetBrains Mono (Google Fonts) |

---

## 📁 Project Structure

```
PropParse/
├── src/                           # Frontend
│   ├── index.html                 # App layout
│   ├── styles.css                 # Dark glassmorphism theme
│   ├── main.js                    # App orchestration & events
│   ├── parser.js                  # Pipeline orchestrator
│   ├── regex-engine.js            # Deterministic field extraction
│   ├── llm-client.js              # OpenAI-compatible LLM client
│   ├── validator.js               # Cross-check & normalize
│   └── export.js                  # CSV/JSON export
├── src-tauri/                     # Rust backend
│   ├── src/
│   │   ├── lib.rs                 # Tauri commands & app state
│   │   ├── sidecar.rs             # llama-server lifecycle
│   │   └── main.rs                # Entry point
│   ├── binaries/                  # llama-server binary (gitignored)
│   ├── resources/models/          # GGUF model file (gitignored)
│   ├── capabilities/default.json  # Security permissions
│   ├── Cargo.toml                 # Rust dependencies
│   └── tauri.conf.json            # App configuration
├── scripts/
│   └── download-model.ps1         # Model & binary downloader
├── package.json
├── .gitignore                     # Excludes models, binaries, secrets
└── README.md
```

---

## 🔐 Privacy & Security

- **Zero data collection** — No telemetry, no analytics, no phone-home
- **No API keys** — No external services, no cloud dependencies
- **Local-only processing** — Text never leaves your machine
- **No secrets in repo** — `.gitignore` blocks `.env`, `.pem`, `.key`, model files, binaries
- **CSP enforced** — Content Security Policy restricts network access to `127.0.0.1:8321` only

---

## 🧪 Supported Formats

### Indonesian (Bahasa Indonesia)
```
Dijual rumah di Kelapa Gading
LT 200 / LB 150
4+1 KT, 3+1 KM
Harga 5M nego
SHM, furnished
Hub 081234567890
```

### English
```
For sale: 2BR apartment in Sudirman
Building area 45sqm
Price: IDR 800jt
Contact +628567890123
```

### Mixed / Abbreviated
```
Ruko BSD 3lt
LT/LB 75/225
Hrg 3.5M nego
BU, SHM
WA 08123456789
```

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+Enter` | Parse messages |
| `Ctrl+V` | Paste into input |
| Click cell | Copy cell value |

---

## 🧩 Future Enhancements

- [ ] WhatsApp Web auto-import
- [ ] OCR for image-based listings
- [ ] Multi-message batch parsing improvements
- [ ] Custom extraction templates
- [ ] CRM integration (Google Sheets, Airtable)
- [ ] macOS and Linux builds

---

## 📝 License

MIT License — see [LICENSE](LICENSE) for details.

---

<p align="center">
  <strong>Built with 🏗️ Tauri + 🧠 llama.cpp + ❤️ for offline-first tools</strong>
</p>
