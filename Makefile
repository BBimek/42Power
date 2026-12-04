# Run in this order: make setup, make ingest, make run.
# No built-in rules: make would otherwise treat Makefile.web as a WEB (tangle) source and fail.
MAKEFLAGS += --no-builtin-rules
.SUFFIXES:
Makefile Makefile.ingestion Makefile.web: ;

.PHONY: setup ingest run test check docker-run docker-stop

setup: ingest-setup

ingest:

test: ingest-setup
	@"$(INGESTION_PYTHON)" -m unittest discover -s tests -v

run: web-serve

# Validates the Leader on Duty game content in config/duty/ (Node.js 18+).
check:
	@node scripts/check-duty-content.mjs

# Docker instead of setup + run (needs Docker; no Python or .venv on your computer).
docker-run:
	@if [ ! -f .env ]; then echo "ERROR: .env is missing. Run 'cp .env.example .env' and change the passwords." >&2; exit 1; fi
	@mkdir -p data/state data/processed data/raw data/uploads
	LEADERHUB_UID=$$(id -u) LEADERHUB_GID=$$(id -g) docker compose up --build

docker-stop:
	docker compose down

include Makefile.ingestion
include Makefile.web