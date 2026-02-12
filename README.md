# Distributed Geometric Simulation Engine

A real-time 3D structural analysis platform with a 4-stage distributed pipeline, interactive CAD-like visualization, and full audit trail.

## Architecture

```
Browser (React + Three.js)
    ↕ Bidirectional WebSocket (vertex drag, live telemetry)
    |
Django + Channels (API Gateway)
    |
    └→ Celery Pipeline (chain + chord):
         Stage 1: Validate Geometry (connectivity, bounds, duplicates)
         Stage 2: Graph Analysis (chord of 3 parallel tasks)
              ├─ Tarjan's Articulation Points
              ├─ Bridge Detection + Redundancy
              └─ Degree Distribution
         Stage 3: FEA Simulation (Direct Stiffness Method, scipy.linalg.solve)
         Stage 4: Report Generation (aggregate + verdict)
    |
    ├→ Redis (intermediate step cache, audit data)
    └→ PostgreSQL (projects, runs, results, pipeline logs)
```

## Quick Start

```bash
docker compose up --build
```

- Frontend: http://localhost:3000
- Backend API: http://localhost:8000/api/projects/
- Admin: http://localhost:8000/admin/

### Local dev (without Docker)

**Prerequisites:** Python 3.12+, Node 20+, Redis on localhost:6379

```bash
# Backend
cd backend
pip install -r requirements.txt
python manage.py migrate
daphne -b 0.0.0.0 -p 8000 config.asgi:application

# Celery worker (separate terminal)
cd backend
celery -A config worker -l info --concurrency=4

# Frontend (separate terminal)
cd frontend
npm install
npm start
```

## How It Works

1. **Select a structure** — Bridge Truss, Building Frame, Geodesic Dome, or Cube
2. **Adjust parameters** — Material stiffness, cross-section, gravity, damping, steps
3. **Click "Run Full Pipeline"** — kicks off 4-stage Celery chain:
   - **Validate**: checks connectivity, bounds, zero-length edges, duplicates
   - **Graph Analysis**: 3 parallel tasks via `chord` — Tarjan's articulation points, bridge detection, degree distribution
   - **FEA**: Direct Stiffness Method — assembles global K matrix, solves Ku=F with SciPy, computes per-element stress/force
   - **Report**: aggregates stats, produces PASS/REVIEW verdict
4. **Watch in real-time** — WebSocket streams each FEA step + audit log entries
5. **Explore results** — toggle stress/displacement/force views, scrub replay slider, inspect audit log
6. **Drag vertices** — CAD-like 3D manipulation, persisted via bidirectional WebSocket

## API Endpoints

| Method | URL | Description |
|--------|-----|-------------|
| GET | `/api/projects/` | List all projects |
| POST | `/api/projects/` | Create a project |
| GET | `/api/projects/:id/` | Get project detail |
| PUT | `/api/projects/:id/` | Update project |
| POST | `/api/projects/:id/simulate/` | Trigger 4-stage pipeline |
| GET | `/api/projects/:id/history/` | Get simulation steps (Redis → DB fallback) |
| GET | `/api/projects/:id/logs/` | Get pipeline audit logs |
| PUT | `/api/projects/:id/vertex/` | Update single vertex position |

## WebSocket Protocol

Connect: `ws://localhost:8000/ws/simulation/<project_id>/`

**Server → Client:**
- `initial_state` — project geometry on connect
- `pipeline_progress` — stage completion with graph_analysis / report data
- `step` — FEA step with stress, vertices, forces
- `audit` — pipeline log entry with stage, level, message, data
- `vertex_update` — another client dragged a vertex
- `done` — pipeline complete with report
- `error` — pipeline failed

**Client → Server:**
- `vertex_drag` — `{ "type": "vertex_drag", "vertex_index": 3, "position": [x, y, z] }`

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Three.js (React Three Fiber + drei) |
| API | Django 5.1, Django REST Framework |
| Real-time | Django Channels, WebSockets |
| Task Queue | Celery 5.4 (chains, chords, groups) |
| Compute | NumPy 2.1, SciPy 1.14 |
| Cache | Redis 7 |
| Database | PostgreSQL 16 |
| Deploy | Docker Compose |
