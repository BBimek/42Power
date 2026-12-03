#!/usr/bin/env bash
# Install/check OS-level dependencies used by the Leader Hub ingestion pipeline.
set -Eeuo pipefail

MODE="${1:---install}"

if ! command -v python3 >/dev/null 2>&1; then
    echo "ERROR: python3 is required. Install Python 3.10 or newer first." >&2
    exit 1
fi

if ! python3 -c 'import sys; raise SystemExit(0 if sys.version_info >= (3, 10) else 1)'; then
    echo "ERROR: Python 3.10 or newer is required. Found: $(python3 --version 2>&1)" >&2
    exit 1
fi

packages=()
add_package() {
    local package="$1"
    local existing
    for existing in "${packages[@]:-}"; do
        [[ "$existing" == "$package" ]] && return
    done
    packages+=("$package")
}

if ! python3 -c 'import venv' >/dev/null 2>&1; then
    add_package "python3-venv"
fi

if [[ "$MODE" == "--install" ]]; then
    command -v ffmpeg >/dev/null 2>&1 || add_package "ffmpeg"

    if ! command -v tesseract >/dev/null 2>&1; then
        add_package "tesseract-ocr"
    fi

    languages=""
    if command -v tesseract >/dev/null 2>&1; then
        languages="$(tesseract --list-langs 2>/dev/null || true)"
    fi
    grep -Fxq "eng" <<< "$languages" || add_package "tesseract-ocr-eng"
    grep -Fxq "ces" <<< "$languages" || add_package "tesseract-ocr-ces"

    # LibreOffice is only needed for old binary .doc files, not .docx.
    if find data/raw -type f -iname '*.doc' -print -quit 2>/dev/null | grep -q .; then
        if ! command -v soffice >/dev/null 2>&1 && ! command -v libreoffice >/dev/null 2>&1; then
            add_package "libreoffice-writer"
        fi
    fi
elif [[ "$MODE" == "--legacy-doc" ]]; then
    if command -v soffice >/dev/null 2>&1 || command -v libreoffice >/dev/null 2>&1; then
        echo "LibreOffice is already installed."
        exit 0
    fi
    add_package "libreoffice-writer"
else
    echo "Usage: $0 [--install|--legacy-doc]" >&2
    exit 2
fi

if (( ${#packages[@]} == 0 )); then
    echo "Required system dependencies are already installed."
    exit 0
fi

if ! command -v apt-get >/dev/null 2>&1; then
    echo "ERROR: Missing system packages: ${packages[*]}" >&2
    echo "Automatic installation is supported on Debian/Ubuntu/WSL using apt-get." >&2
    echo "Install the listed packages with your operating system's package manager." >&2
    exit 1
fi

if (( EUID == 0 )); then
    APT=(apt-get)
elif command -v sudo >/dev/null 2>&1; then
    APT=(sudo apt-get)
else
    echo "ERROR: Installing ${packages[*]} requires root privileges or sudo." >&2
    exit 1
fi

echo "Installing missing system packages: ${packages[*]}"
"${APT[@]}" update
"${APT[@]}" install -y "${packages[@]}"

echo "System dependency installation complete."
