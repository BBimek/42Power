# Leader Hub – content ingestion and tagging pipeline

This local pipeline turns the source files in `data/raw/` into a searchable, filterable content index in `data/processed/`.

It is designed for the Leader Hub prototype: documents are classified by **what their contents are about**, then enriched with attributes such as language, format, segment, category and topic tags. The website can use those attributes to filter the content. For example, selecting `EN` returns English documents, while selecting `PEOPLE_AND_LEADERSHIP` returns content in that broad segment.

## What the pipeline does

1. Recursively scans `data/raw/` (subfolders are supported) and the library uploads in `data/uploads/` (paths start with `@uploads/`).
2. Detects the file format and extracts its readable content.
3. Detects the language (`EN`, `CS`, `MIXED`, `OTHER` or `UNKNOWN`).
4. Matches the extracted content against configurable topic keywords. The filename is **not** used to decide the document's topic.
5. Assigns one or more detailed categories and one or more broad segments.
6. Creates a consistent set of tags that can be used by the website.
7. Cleans the text for reading and search (`pipelines/textclean.py`: removes timestamps, slide and page markers, OCR bullets, repeated lines) and adds `text`, a clean `title` and a `summary` to every record.
8. For uploads, a topic chosen on upload (`data/uploads/.topics.json`) wins; when the keyword rules are unsure and `LLM_API_KEY` is set, Claude picks the topics.
9. Regenerates JSON indexes and filter options in `data/processed/`.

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

## Setup

Requires Python 3.11 or newer.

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

`make setup` installs the core dependencies below; `make setup-full` also installs the transcription and OCR parts. Files that need a missing tool are skipped and tried again on the next run.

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

The pipeline creates or replaces `data/processed/` on every run. Example output:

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

Use `--verbose` to see detailed logs:

```bash
python -m pipelines.ingest --verbose
```

## Python or AI processing

Without `LLM_API_KEY` the pipeline uses Python only. With a key in `.env` (and the `anthropic` package from `make setup`), new and changed files are also sent to Claude once (`pipelines/enrich.py`, the call is `enrich_document` in `src/leaderhub/assistant.py`):

- clean title and 2–3 sentence summary in Czech and English (`title_i18n`, `summary_i18n`; `title` and `summary` use the document's own language);
- topics from `config/categories.json` (`classification_method: "ai"`);
- 3–5 questions the document answers (`questions`), also indexed for search so a Czech question finds an English document;
- `leader_relevant: false` for files that are not about leading people or working at the company;
- for audio, video, OCR and images: a corrected `text`. Images and slides without text are sent as pictures.

Every record has `ingest_method` (`ai` or `python`); AI records also have `ai: {model, prompt_version, processed_at}`. Results are cached by file hash in `data/state/ai-ingest/` and merged into every run, also without a key. Raise `AI_PROMPT_VERSION` in `pipelines/enrich.py` after changing the prompt: older results then show as "AI, older version".

```bash
python -m pipelines.ingest                # new and changed files: Python + AI when a key is set
python -m pipelines.ingest --ai-upgrade   # also every unchanged Python (or older AI) document, one at a time (make ingest-ai)
python -m pipelines.ingest --no-ai        # never call Claude
```

A failed call keeps the Python result and is counted in `manifest.json` (`ai_failed_this_run`).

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
- `data/state/ai-ingest/` (cached AI results) is ignored too. Deleting it means documents are processed by AI again.
- Source code, configuration, requirements and setup instructions belong in Git.
- Use only the synthetic/mock data permitted by the hackathon. Do not commit real company information, personal data or secrets.

## Tests

```bash
python -m unittest discover -s tests -v
```

The tests use synthetic text fixtures and do not require the media transcription model or Tesseract.
