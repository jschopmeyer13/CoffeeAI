# Roasti FastAPI + LangGraph Backend

This service handles Gemini-backed features for Roasti, including:

- `/api/gemini/generate-content` for image parsing and structured extraction
- `/api/gemini/chat` for the agentic coffee assistant

The chat agent reads the shared journal file directly and uses tools to fetch only the journal slices it needs.

## Install

```bash
cd /home/jschopme/personal/roasting/Roasti
python -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
```

## Run

```bash
cd /home/jschopme/personal/roasting/Roasti
source .venv/bin/activate
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

Run Vite separately in another shell:

```bash
cd /home/jschopme/personal/roasting/Roasti
npm run dev -- --host 0.0.0.0
```

Or start the Python API with the package script:

```bash
cd /home/jschopme/personal/roasting/Roasti
npm run api:dev
```

## Environment

The backend uses the same env values as Roasti:

- `GEMINI_API_KEY`
- `COFFEE_GRAPH_MODEL`
- `ROASTI_SHARED_PASSCODE`
- `ROASTI_DATA_PATH`

Optional:

- `ROASTI_GEMINI_BACKEND_URL`
  Default: `http://127.0.0.1:8000`
