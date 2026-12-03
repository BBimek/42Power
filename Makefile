.PHONY: setup ingest run test check run-academy

setup: ingest-setup

ingest:

test: ingest-setup
	@"$(INGESTION_PYTHON)" -m unittest discover -s tests -v

run: web-serve

# johtadro's prototype "Škoda Training Academy" with its local Groq bridge (opens a browser on a free port).
# The AI coach needs GROQ_API_KEY, read from .env when it is set there.
run-academy:
	@set -a; if [ -f .env ]; then . ./.env; fi; set +a; python3 prototypes/training-academy/server.py

# Validates the Leader on Duty game content in config/duty/ (Node.js 18+).
check:
	@node scripts/check-duty-content.mjs

include Makefile.ingestion
include Makefile.web