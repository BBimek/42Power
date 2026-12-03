.PHONY: setup ingest run test run-duty check

setup: ingest-setup

ingest:

test: ingest-setup
	@"$(INGESTION_PYTHON)" -m unittest discover -s tests -v

run: web-serve

# Alex's prototype "Leader on Duty" (Node.js 18+, no packages): http://localhost:8080
run-duty:
	@node src/server.js

# Validates the Leader on Duty content in config/content/.
check:
	@node scripts/check-content.js

include Makefile.ingestion
include Makefile.web