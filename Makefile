.PHONY: setup ingest run check

# Checks Node.js and creates .env from the example if it is missing.
setup:
	@node -e "const v=+process.versions.node.split('.')[0]; if(v<18){console.error('Node.js 18+ required, found '+process.version); process.exit(1)}"
	@test -f .env || (cp .env.example .env && echo "Created .env from .env.example")
	@echo "Setup done. Run 'make run'."

ingest:
	@echo "TODO: Implement the data pipeline"
	@exit 1

# Starts the game at http://localhost:8080 (or PORT from .env).
run:
	@node src/server.js

# Validates game content references (locations, policies, contacts, team).
check:
	@node scripts/check-content.js
