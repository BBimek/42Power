# Leader Hub – content ingestion and tagging pipeline

This local pipeline turns the source files in `data/raw/` into a searchable, filterable content index in `data/processed/`.

It is designed for the Leader Hub prototype: documents are classified by **what their contents are about**, then enriched with attributes such as language, format, segment, category and topic tags. The website can use those attributes to filter the content. For example, selecting `EN` returns English documents, while selecting `PEOPLE_AND_LEADERSHIP` returns content in that broad segment.

## What the pipeline does

1. Recursively scans `data/raw/` (subfolders are supported).
2. Detects the file format and extracts its readable content.
3. Detects the language (`EN`, `CS`, `MIXED`, `OTHER` or `UNKNOWN`).
4. Matches the extracted content against configurable topic keywords. The filename is **not** used to decide the document's topic.
5. Assigns one or more detailed categories and one or more broad segments.
6. Creates a consistent set of tags that can be used by the website.
7. Regenerates JSON indexes and filter options in `data/processed/` from the current document records.
8. Reuses cached extraction for files whose SHA-256 hash has not changed.

The raw files are only read. They are never renamed, moved or changed.

## Supported formats

| Format | Extraction | Extra requirements |
|---|---|---|
| DOCX | Paragraphs, tables, headers and footers | Core requirements |
| DOC | Conversion to text | LibreOffice installed and available as `soffice` |
| PDF | Selectable text; OCR on scanned pages when available | OCR extras and Tesseract for scanned pages |
| PPTX | Slide text, tables and speaker notes | Core requirements |
| XLSX | Worksheet names and cell values | Core requirements |
| CSV, TXT, MD, JSON, HTML | Text extraction | Core requirements |
| SRT, VTT | Subtitle text | Core requirements |
| PNG, JPG, TIFF, BMP | OCR | OCR extras and Tesseract |
| WAV, MP3, M4A, FLAC, OGG, AAC, WMA | Speech transcription | Media extras |
| MP4, MOV, MKV, WEBM, AVI, M4V | Extract audio track and transcribe speech | Media extras and FFmpeg |

**Video limitation:** this version transcribes the audio track. It does not yet read text that appears only visually inside video frames. If a video is a screen recording or presentation with no narration, its frame content will not be indexed by this version.

## Makefile workflow (Linux / WSL Ubuntu)

If your repository already has a root `Makefile`, keep it and add this line to it:

```make
include Makefile.ingestion
```

Copy `Makefile.ingestion` and `scripts/check_ingestion_system_deps.sh` into the repository, preserving the `scripts/` directory. Then run:

```bash
make ingest-setup   # creates .venv, installs Python packages and missing system tools
make ingest         # checks/setup dependencies, then incrementally processes data/raw/
make ingest-test    # runs the ingestion unit tests
make ingest-check   # verifies installed dependencies
make ingest-clean   # removes generated data/processed/ files only
```

The setup target is intended for Debian/Ubuntu/WSL. If system packages are missing, it uses `sudo apt-get` to install FFmpeg and Tesseract with English and Czech language packs. It installs LibreOffice Writer only when legacy `.doc` files are present. The Python virtual environment and all three requirements files are installed automatically.

The Makefile targets are prefixed with `ingest-` to avoid colliding with targets in your existing project Makefile.

## Setup

Requires Python 3.10 or newer.

Create and activate a virtual environment:

```bash
python -m venv .venv
```

Windows PowerShell:

```powershell
.venv\Scripts\Activate.ps1
```

Linux / macOS:

```bash
source .venv/bin/activate
```

Install core dependencies:

```bash
python -m pip install -r requirements.txt
```

### Audio and video transcription

Install the optional transcription dependency:

```bash
python -m pip install -r requirements-media.txt
```

Install **FFmpeg** separately and make sure the `ffmpeg` executable is available on `PATH`. It is used to extract the audio track from video files.

The first transcription run downloads the selected Whisper model. By default, the pipeline uses the `base` model on CPU with `int8`. You can change this with environment variables:

```bash
# Windows PowerShell
$env:LEADER_HUB_WHISPER_MODEL = "small"
$env:LEADER_HUB_WHISPER_DEVICE = "cpu"

# Linux / macOS
export LEADER_HUB_WHISPER_MODEL=small
export LEADER_HUB_WHISPER_DEVICE=cpu
```

For supported NVIDIA GPU setups, set `LEADER_HUB_WHISPER_DEVICE=cuda` and an appropriate compute type. The default CPU settings are the safer starting point for a hackathon laptop.

### OCR for images and scanned PDFs

Install the Python packages:

```bash
python -m pip install -r requirements-ocr.txt
```

Also install the **Tesseract OCR application** and its Czech and English language data. Make sure `tesseract` is available on `PATH`.

Without these optional components, media or image files are still indexed with warnings, but they will not have extracted text and therefore cannot be reliably classified by content.

## Run the pipeline

1. Put the permitted synthetic/sample files into `data/raw/`. Keep the original file names if possible; subfolders are fine.
2. Run:

```bash
python -m pipelines.ingest
```

The pipeline checks the SHA-256 hash of every supported source file on each run. It only extracts and classifies new or modified files. Unchanged records are reused from the previous `data/processed/documents.json` index. It still rebuilds the small JSON indexes and filter counts so that new, changed or deleted files are reflected consistently.

Files removed from `data/raw/` are removed from the generated index on the next run. A change to `config/categories.json` or `config/segments.json` reclassifies the cached extracted text without extracting the original files again.

Use these options when needed:

```bash
# Re-extract every supported file from scratch
python -m pipelines.ingest --force --verbose

# Retry files whose previous extraction did not produce usable text
python -m pipelines.ingest --retry-failed --verbose
```

The pipeline creates or replaces the generated `data/processed/` index directory on each run, but does not re-extract unchanged files. Example output:

```text
data/
├── raw/                         # local source files; ignored by Git
└── processed/                   # generated output; ignored by Git
    ├── documents.json           # complete indexed document records
    ├── filters.json             # languages, segments, categories, formats and tag counts
    ├── manifest.json            # processing summary and skipped files
    ├── categories/              # one index per detailed topic
    └── segments/                # one index per broad segment
```

Alternative source/output paths:

```bash
python -m pipelines.ingest --raw ./my-documents --output ./build/processed
```

Use `--verbose` to see detailed logs, including which files are newly processed and which are skipped as unchanged:

```bash
python -m pipelines.ingest --verbose
```

The terminal summary includes counts for new, changed/reprocessed, unchanged reused, retried and removed files. The same information is recorded in `manifest.json`.

## How classification is organised

### Broad segments

The ten leadership topics from the hackathon brief are grouped into three higher-level segments. A document can belong to more than one segment if its content matches topics in multiple areas.

| Segment ID | Included categories |
|---|---|
| `people_and_leadership` | Leadership & team; Transition into new leadership role; Team development; Communication |
| `business_and_strategy` | Strategy & goals; Finance & budget; Culture & values |
| `company_operations` | HR processes; Digital tools & AI; Legal & safety |

The mapping is configurable in `config/segments.json`.

### Detailed categories

The topic definitions and Czech/English keyword lists are in `config/categories.json`. The classifier looks for those terms in the **extracted content**. Multiple matching categories can be assigned. It records matched keywords and a confidence label. A document with no clear topic, or only weak matches, is marked `review_required: true`.

This is a transparent keyword-based baseline, not an AI model or semantic search. It can miss synonyms and may occasionally match a word in the wrong context. For a real rollout, review the results in the admin interface and expand the keyword lists using the supplied sample content.

### Language tags

The recommended language detector is `langdetect`, installed by `requirements.txt`. If it is unavailable, the pipeline uses a conservative local keyword/diacritic fallback.

- `EN`: English
- `CS`: Czech
- `MIXED`: meaningful Czech and English content were both detected
- `OTHER`: another language was detected with confidence
- `UNKNOWN`: not enough evidence

A mixed-language document has both `CS` and `EN` in its `languages` and `tags` arrays, so filtering for `EN` can include it.

## Output record example

A record in `documents.json` looks like this (illustrative values):

```json
{
  "id": "doc_0123456789abcdef",
  "title": "Team feedback guide",
  "file_format": "DOCX",
  "file_type": "DOCUMENT",
  "language": "EN",
  "languages": ["EN"],
  "segments": ["people_and_leadership"],
  "categories": ["leadership_team", "communication"],
  "tags": [
    "EN",
    "DOCX",
    "DOCUMENT",
    "PEOPLE_AND_LEADERSHIP",
    "LEADERSHIP_TEAM",
    "COMMUNICATION",
    "FEEDBACK"
  ],
  "summary": "A short preview of the extracted content...",
  "content": "The complete extracted text...",
  "review_required": false
}
```

The `tags` array is intended for simple exact-match filtering. For example, a frontend can show all English material by checking `document.tags.includes("EN")`.

## Example frontend filtering

```javascript
function filterDocuments(documents, filters) {
    return documents.filter((document) => {
        const languageMatches = !filters.language
            || document.tags.includes(filters.language);

        const segmentMatches = !filters.segment
            || document.segments.includes(filters.segment);

        const categoryMatches = !filters.category
            || document.categories.includes(filters.category);

        const formatMatches = !filters.format
            || document.file_format === filters.format;

        return languageMatches && segmentMatches && categoryMatches && formatMatches;
    });
}

// Example: English documents in the people and leadership segment.
const results = filterDocuments(allDocuments, {
    language: "EN",
    segment: "people_and_leadership",
    category: null,
    format: null
});
```

Use `filters.json` to populate the website's dropdowns and show the number of documents in each filter option. For a larger content library, serve these JSON files through a local backend rather than having the browser access arbitrary filesystem paths.

## Git and data handling

- `data/raw/` is ignored by Git. Each developer places the allowed files locally.
- `data/processed/` is ignored because it can be regenerated from raw files.
- Source code, configuration, requirements and setup instructions belong in Git.
- Use only the synthetic/mock data permitted by the hackathon. Do not commit real company information, personal data or secrets.

## Tests

```bash
python -m unittest discover -s tests -v
```

The tests use synthetic text fixtures and do not require the media transcription model or Tesseract. They also verify incremental behaviour: unchanged files are not extracted again, modified files are reprocessed, and removed files disappear from the generated index.
