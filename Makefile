.PHONY: setup ingest run test run-duty check run-academy

setup: ingest-setup

ingest:

test: ingest-setup
	@"$(INGESTION_PYTHON)" -m unittest discover -s tests -v

run: web-serve

# Alex's prototype "Leader on Duty" (Node.js 18+, no packages): http://localhost:8080
run-duty:
	@node prototypes/leader-on-duty/server.js

# johtadro's prototype "Škoda Training Academy" with its local Groq bridge (opens a browser on a free port).
# The AI coach needs GROQ_API_KEY, read from .env when it is set there.
run-academy:
	@set -a; if [ -f .env ]; then . ./.env; fi; set +a; python3 prototypes/training-academy/server.py

# Validates the Leader on Duty content in prototypes/leader-on-duty/content/.
check:
	@node prototypes/leader-on-duty/check-content.js

include Makefile.ingestion
include Makefile.web