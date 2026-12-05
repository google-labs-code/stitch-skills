---
name: stitch::upload-to-stitch
description: >-
  Upload local assets (images, mockups, extracted HTML, design markdown) to a Stitch project.
  ALWAYS use this skill when you need to upload visual assets, HTML pages, or design docs
  to Stitch, particularly when direct MCP tool calls fail or truncate due to
  base64 token limits.
allowed-tools:
  - "stitch*:*"
  - "Bash"
  - "Read"
  - "Write"
  - "web_fetch"
---

# Upload-to-Stitch

Upload local assets (images, mockups, HTML, and markdown files) to a Stitch project.

## Choosing the Upload Method (V2 vs. Script / V1)

- **V2 MCP Direct (`file_save` + `canvas_add`) — Preferred for UTF-8 HTML & Markdown on `/mcp/v2`:**
  When connected to `/mcp/v2` and uploading text files (`.html`, `.md`, `DESIGN.md`) that fit within tool-call limits, save plain UTF-8 `content` directly with `file_save` and place the file on the 2D canvas with `canvas_add` (no base64 encoding or API key extraction needed):
  1. Call `file_save` with `project_id` and `files: [{path, content, mime_type}]`.
  2. Call `canvas_add` once for each user-visible file (do **not** call `canvas_add` for helper CSS/JS assets, and do **not** call it again when updating an existing file):
     - Screens: `source_type: "SCREEN"`, `device_type: "DESKTOP"` or `"MOBILE"` (or explicit `width` ≥ 390), `title: "<route or title>"`
     - Design system (`DESIGN.md`): `source_type: "DESIGN_SYSTEM"`, `title: "Design System"`
     - Standalone HTML prototype: `source_type: "HTML"`
     - Markdown document: `source_type: "DOCUMENT"`
  3. **Legacy V1 projects on `/mcp/v2`:** If `file_save` or `canvas_add` rejects a legacy (non-`DESIGN_V2`) project, tell the user to open `https://stitch.withgoogle.com/projects/<projectId>` to upgrade it to Canvas, or switch to/create a Canvas project.
- **Python Upload Script (`scripts/upload_to_stitch.py`) — Required for large files, binary images, or `/mcp/v1`:**
  Binary images (`.png`, `.jpg`, `.webp`) and very large HTML files exceed LLM output token limits (~16K tokens) when base64-encoded, and `/mcp/v1` has no `file_save` tool. Use the script below to send the file directly over HTTP.

## Steps (Python Upload Script / V1)

### 1. Identify Target Project

Use `project_list` (V1: `list_projects`) to find the correct `projectId`.

### 2. Get the API Key

Locate your active MCP server configuration file and extract the API key:
- **Antigravity**: `.gemini/antigravity/mcp_config.json` or `.gemini/jetski/mcp_config.json`
- **Gemini CLI**: `~/.gemini/settings.json` or `~/.gemini/extensions/Stitch/gemini-extension.json`
- **Claude Code**: `~/.claude.json`

Extract:
- **API Key**: From the `X-Goog-Api-Key` header or auth argument
- **MCP URL** (optional): From the `httpUrl` or endpoint argument (defaults to
  `https://stitch.googleapis.com`)

> [!IMPORTANT]
> If you cannot find the API key in any of these locations, or if you cannot access these files, you MUST ask the user to provide the Stitch API key. Do not proceed without a valid API key.

### 3. Run Upload Script

> [!WARNING]
> **Checkpoint — User Confirmation Required.**
> Before running the upload script, you **MUST** pause and present the file(s)
> to be uploaded (paths, sizes, and types) to the user and wait for explicit
> approval. Do **NOT** execute the upload script until the user confirms.

Use `run_command` to execute the Python script:

```bash
python3 <SKILL_DIR>/scripts/upload_to_stitch.py \
  --project-id <PROJECT_ID> \
  --file-path <PATH_TO_FILE> \
  --api-key <API_KEY> \
  [--api-url <STITCH_API_URL>] \
  [--title <SCREEN_TITLE>] \
  [--generated-by <GENERATED_BY>] \
  [--create-screen-instances]
```

> [!TIP]
> **macOS / SSL Certificate Troubleshooting:**
> If the upload fails with `ssl.SSLCertVerificationError: [SSL: CERTIFICATE_VERIFY_FAILED] unable to get local issuer certificate`, this means your Python installation does not have root certificate authorities configured.
> 
> The script automatically attempts to use the `certifi` package to load the CA bundle if it is installed in your python environment. If `certifi` is not installed, you can either install it (`pip install certifi`) or manually supply the `SSL_CERT_FILE` environment variable when running the script:
> ```bash
> SSL_CERT_FILE=$(python3 -c "import certifi; print(certifi.where())") python3 <SKILL_DIR>/scripts/upload_to_stitch.py \
>   --project-id <PROJECT_ID> \
>   --file-path <PATH_TO_FILE> \
>   --api-key <API_KEY> \
>   [--api-url <STITCH_API_URL>] \
>   [--title <SCREEN_TITLE>] \
>   [--generated-by <GENERATED_BY>]
> ```

### Supported File Types

| Extension | MIME Type |
|:---|:---|
| `.png` | `image/png` |
| `.jpg`, `.jpeg` | `image/jpeg` |
| `.webp` | `image/webp` |
| `.html`, `.htm` | `text/html` |
| `.md` | `text/markdown` |

The script auto-detects MIME type from the file extension.

### Script Options

- `--project-id`: **Required**. The Stitch project ID.
- `--file-path`: **Required**. Path to the local file to upload.
- `--api-key`: **Required**. API key for Stitch authorization.
- `--api-url`: Optional. Base URL of the Stitch API. Defaults to `https://stitch.googleapis.com`.
- `--title`: Optional. Title for the uploaded screen. When uploading extracted HTML from a web app, set this to the **route path** of the page (e.g., `'/dashboard'`, `'/settings/profile'`, `'/inbox'`) so that the screen name/title in Stitch clearly identifies the route.
- `--generated-by`: Optional. Specify how the uploaded file was generated (e.g., 'stitch::extract-static-html' skill, 'Claude Code', 'Codex', 'Gemini' etc.).
- `--create-screen-instances` / `--no-create-screen-instances`: Optional. Whether to create screen instances for canvas display (defaults to true).