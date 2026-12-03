#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [ -z "${GROQ_API_KEY:-}" ]; then
  read -rsp "Enter Groq API key (hidden): " GROQ_API_KEY
  echo
fi
export GROQ_API_KEY
python3 test_groq.py
unset GROQ_API_KEY
