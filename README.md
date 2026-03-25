# Roasti

Roasti is a local-first coffee journal for tracking:

- coffee beans and green beans
- brew recipes and live brew sessions
- roast profiles and active roasts
- shared journal data across desktop and phone on the same network
- Gemini-powered bag scanning and an agentic coffee assistant

The frontend is a Vite + React app. AI features run through a local FastAPI backend with LangGraph/LangChain.

<p align="center">
  <img src="images/full%20screen.png" alt="Roasti overview" width="920" />
</p>

## Features

- Bean library with bag-photo storage and Gemini-assisted bag parsing
- Green bean library for roasting workflow
- Saved brew recipes and live brew timer flows
- Saved roast profiles and active roast tracking
- Shared journal storage in a local JSON file
- Coffee assistant chat that can query the journal only when needed
- Mobile-friendly local-network access for use while brewing or roasting

## Screenshots

<p align="center">
  <img src="images/assistant.png" alt="Roasti coffee assistant" width="420" />
  <img src="images/active_roast.png" alt="Roasti active roast tracker" width="420" />
</p>

<p align="center">
  <img src="images/profiles.png" alt="Roasti profiles view" width="420" />
  <img src="images/redesign-brainstorm/bean_library.png" alt="Roasti bean library" width="420" />
</p>

## Project Structure

```text
Roasti/
├── backend/                # FastAPI + LangGraph/LangChain Gemini backend
├── src/                    # React frontend
├── data/                   # Local shared journal JSON (ignored by git)
├── .env.local              # Local secrets and config (ignored by git)
├── .env.example            # Safe environment template
├── package.json            # Frontend scripts
└── vite.config.js          # Vite config + local proxy middleware
```

## Requirements

- Node.js 18+
- npm
- Python 3.11+

## Environment Setup

Create a local env file from the template:

```bash
cp .env.example .env.local
```

Then update `.env.local` with your real values:

```env
COFFEE_GRAPH_MODEL=gemini_model
GEMINI_API_KEY=your_real_gemini_api_key
ROASTI_SHARED_PASSCODE=your_password
ROASTI_ALLOWED_HOSTS=path1, path2
ROASTI_DATA_PATH=data_path
ROASTI_GEMINI_BACKEND_URL=backend_url
```


## First-Time Setup

### 1. Install frontend dependencies

```bash
npm install
```

### 2. Create a Python virtual environment

```bash
python -m venv .venv
source .venv/bin/activate
```

### 3. Install backend dependencies

```bash
pip install -r backend/requirements.txt
```

## Running the App

Roasti needs two local services:

1. the FastAPI backend for Gemini features
2. the Vite frontend for the UI

### Terminal 1: Start the Python backend

```bash
source .venv/bin/activate
npm run api:dev
```

This starts the FastAPI service on `http://127.0.0.1:8000`.

### Terminal 2: Start the frontend

```bash
npm run dev
```

To access the app on your phone while on the same network:

```bash
npm run dev -- --host 0.0.0.0
```

Then open the Vite URL shown in the terminal, or your machine's LAN IP with the Vite port.

## Usage

### Beans

- Add a brewable bean manually or from a bag photo
- Store bag images with the bean entry
- Save links or QR-derived URLs from packaging

### Brews

- Create reusable brew recipes
- Import recipe screenshots with Gemini
- Log active brews and save adjusted recipes
- Use espresso-specific brew logging fields when the method is Espresso

### Roasts

- Add green beans to your roast inventory
- Create and edit roast profiles
- Start an active roast from a saved bean and optional roast profile
- Track first crack and development timing live
- Save completed roasts back into the journal

### Chat

- Ask general coffee questions
- Ask about your own beans, brews, roasts, and saved profiles
- The backend agent only fetches journal data when relevant to the question

## Data Storage

Roasti stores shared journal data in a single local JSON file:

```text
data/roasti-journal.json
```

This file is:

- shared between desktop and phone when both use your locally hosted instance
- ignored by git
- not encrypted by default

## Security Notes

- Gemini API requests are made from the FastAPI backend, not the browser
- your API key is not bundled into the frontend
- if you run Vite on your local network, devices that can reach the app can use Gemini through your server unless blocked by the shared passcode
- use this on trusted home networks only

## Troubleshooting

### Chat or scan features are disabled

Check:

1. the FastAPI backend is running
2. Vite is running
3. `.env.local` contains `GEMINI_API_KEY`
4. you entered the shared passcode if prompted

### "Python AI backend offline"

Start the backend again:

```bash
source .venv/bin/activate
npm run api:dev
```

### "Gemini key missing"

Add `GEMINI_API_KEY` to `.env.local`, then restart both services.


## Backend Notes

The FastAPI backend lives in `backend/README.md` and provides:

- `/api/gemini/status`
- `/api/gemini/generate-content`
- `/api/gemini/chat`

## License

See `LICENSE`.
