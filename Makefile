# Run in this order: make setup, make ingest, make run.
# No built-in rules: make would otherwise treat Makefile.web as a WEB (tangle) source and fail.
MAKEFLAGS += --no-builtin-rules
.SUFFIXES:
Makefile Makefile.ingestion Makefile.web: ;

.PHONY: setup ingest run test check

setup: ingest-setup

ingest:

test: ingest-setup
	@"$(INGESTION_PYTHON)" -m unittest discover -s tests -v

run: web-serve

# Validates the Leader on Duty game content in config/duty/ (Node.js 18+).
check:
	@node scripts/check-duty-content.mjs

include Makefile.ingestion
include Makefile.web