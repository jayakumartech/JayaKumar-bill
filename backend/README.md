# JayaKumar Bill API — Foundation

## Run locally
Python 3.12+ is recommended.

```sh
cd backend
python -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

On Android, these commands may be run in a compatible Python environment, but the recommended workflow is GitHub Codespaces or another browser-based development environment if local package compilation is difficult.

## Endpoints
- `GET /health/live`: process liveness only.
- `GET /health/ready`: deliberately returns 503 until infrastructure probes are implemented.
- `GET /api/v1`: API foundation metadata.

## Safety boundary
No authentication, database writes, company registration, or product endpoints are enabled yet. Do not treat this skeleton as production-ready. The provider and database connection strategy must be selected before adding protected business endpoints. No secrets belong in this repository.
