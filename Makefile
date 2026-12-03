.PHONY: setup ingest run

setup: ingest-setup

ingest:

run: web-serve

include Makefile.ingestion
include Makefile.web