.PHONY: setup ingest run test

setup: ingest-setup

ingest:

test: ingest-setup
	@"$(INGESTION_PYTHON)" -m unittest discover -s tests -v

run: web-serve

include Makefile.ingestion
include Makefile.web