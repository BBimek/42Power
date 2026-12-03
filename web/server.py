#!/usr/bin/env python3
"""Serve the Leader Hub frontend and local data from the repository root."""

from __future__ import annotations

import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from functools import partial


def main() -> int:
    project_root = Path(__file__).resolve().parents[1]
    parser = argparse.ArgumentParser(description="Run the local Leader Hub website.")
    parser.add_argument("--host", default="127.0.0.1", help="Bind address (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8000, help="HTTP port (default: 8000)")
    args = parser.parse_args()

    handler = partial(SimpleHTTPRequestHandler, directory=str(project_root))
    server = ThreadingHTTPServer((args.host, args.port), handler)
    print("Leader Hub is running.")
    print(f"Website: http://{args.host}:{args.port}/web/")
    print(f"Serving project root: {project_root}")
    print("Press Ctrl+C to stop the server.")

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping Leader Hub...")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
