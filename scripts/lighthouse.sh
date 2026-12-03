#!/usr/bin/env bash
# Run Lighthouse against the running app (start it first with `make run`).
# Needs Node.js 18+ (npx) and Chrome. Set CHROME_PATH if Chrome is not found automatically.
# Usage: scripts/lighthouse.sh [base-url] [output-dir]
set -euo pipefail

BASE_URL="${1:-http://127.0.0.1:8000}"
OUT_DIR="${2:-lighthouse-reports}"
USER_NAME="${APP_DEMO_USER:-leader}"
USER_PASSWORD="${APP_DEMO_PASSWORD:-leader123}"
LIGHTHOUSE="lighthouse@12.2.1"

mkdir -p "$OUT_DIR"

# Log in with the dummy demo account so pages behind the login can be audited.
TOKEN=$(curl -s -i -H 'Content-Type: application/json' \
  -d "{\"username\":\"$USER_NAME\",\"password\":\"$USER_PASSWORD\"}" "$BASE_URL/api/login" \
  | tr -d '\r' | sed -n 's/^Set-Cookie: leaderhub_session=\([^;]*\).*/\1/p')
if [ -z "$TOKEN" ]; then
  echo "ERROR: login failed. Is the app running at $BASE_URL?" >&2
  exit 1
fi
HEADERS="{\"Cookie\":\"leaderhub_session=$TOKEN\"}"

run() {
  local name="$1" url="$2" preset="$3"
  local extra=()
  [ "$preset" = "desktop" ] && extra+=(--preset=desktop)
  echo "Lighthouse: $name ($preset)"
  npx --yes "$LIGHTHOUSE" "$url" "${extra[@]}" --quiet --chrome-flags="--headless=new" \
    --extra-headers="$HEADERS" --output=json --output=html \
    --output-path="$OUT_DIR/$name-$preset" >/dev/null
}

for preset in mobile desktop; do
  run journey "$BASE_URL/web/#/journey" "$preset"
  run library "$BASE_URL/web/library.html" "$preset"
done

# Print a short score table from the JSON reports.
PYTHON_BIN=$(command -v python3 || command -v python)
"$PYTHON_BIN" - "$OUT_DIR" <<'EOF'
import json, pathlib, sys
for path in sorted(pathlib.Path(sys.argv[1]).glob("*.report.json")):
    data = json.loads(path.read_text(encoding="utf-8"))
    scores = {k: round(v["score"] * 100) for k, v in data["categories"].items()}
    print(f"{path.stem:28} {scores}")
EOF
echo "HTML reports: $OUT_DIR/"
