---
name: stitch::code-to-design
description: >-
  Convert frontend code (Vite, React, Angular, Vue, etc.) to a Stitch Design by chaining
  static HTML extraction, design system extraction, and file upload. **ALWAYS** use this skill when the user's intent is to move existing web apps or React/Angular/Vue components into Stitch (e.g., requests to "save", "migrate", or "upload"). You must use this skill even for simple "save" operations, as it is the only way to ensure the design system is extracted and assets are properly linked.
allowed-tools:
  - "stitch*:*"
  - "Bash"
  - "Read"
  - "Write"
  - "web_fetch"
---

# Code to Design

Transform your existing frontend code (React + Vite, Next.js, Angular, Vue, etc.) into a Stitch Design so you can iterate and improve it using Stitch.

This skill orchestrates three other skills in sequence:
1. `extract-static-html`: Extract a single self-contained HTML file from your build output or running dev server (e.g., Vite dev server or Angular CLI `ng serve`).
2. `extract-design-md`: Analyze the source code (including Angular `angular.json`, external `.html` templates, theme files, and components) to create a design system (DESIGN.md).
3. `upload-to-stitch`: Upload that HTML file and the design system to your Stitch project.

## Workflow

Follow these steps to convert your existing code.

### Prerequisites

- A running local dev server (e.g. `npm run dev`, `ng serve`) OR a built web application directory containing `index.html` and assets.
- Target Stitch `projectId` (use `project_list` on `/mcp/v2`, or `list_projects` on `/mcp/v1`, if unknown). On `/mcp/v2`, if the target is a legacy (non-`DESIGN_V2`) project and `file_save`/`canvas_add` rejects it, tell the user to open `https://stitch.withgoogle.com/projects/<projectId>` to upgrade it to Canvas, or create/select a Canvas project.

### Steps

#### 1. Extract Self-Contained HTML

Delegate to the `extract-static-html` skill to generate a standalone HTML file.
Read [skills/extract-static-html/SKILL.md](../extract-static-html/SKILL.md) for detailed instructions and script usage.

Expected output: A single file like `/path/to/extracted/standalone.html`.

#### 2. Verify HTML (Optional — User-Driven)

After extraction, inform the user of the output file path so they can manually
verify in a browser if desired. **Do not block on verification** — proceed
directly to Step 3.

If the user reports issues after reviewing, fix them before continuing.

#### 3. Extract Design System (File)

Delegate to the `extract-design-md` skill to analyze the project's source files
(components, stylesheets, theme configs) and produce a design system. Read
[skills/extract-design-md/SKILL.md](../extract-design-md/SKILL.md) for the
full analysis workflow.

Write `.stitch/DESIGN.md` following the `extract-design-md` skill's output
structure.

#### 4. Upload DESIGN.md and Create Design System in Stitch

Delegate to the `manage-design-system` skill to upload `DESIGN.md` and register
the design system in Stitch. Read
[skills/manage-design-system/SKILL.md](../manage-design-system/SKILL.md) for
the full workflow (on `/mcp/v2`, `file_save` + `canvas_add` with
`source_type: "DESIGN_SYSTEM"`; on `/mcp/v1`, upload script with
`--generated-by 'stitch::code-to-design'` +
`create_design_system_from_design_md`).

#### 5. Upload HTML to Stitch

Delegate to the `upload-to-stitch` skill to upload the extracted HTML file.
Read [skills/upload-to-stitch/SKILL.md](../upload-to-stitch/SKILL.md) for
detailed instructions:

- **V2 (`/mcp/v2`, preferred for text HTML under token limits):** Save the HTML
  with `file_save` (e.g., `path: "screens/<slug>/index.html"`,
  `mime_type: "text/html"`) and place it on the canvas with `canvas_add`
  (`source_uri`, `title` set to the route path such as `'/dashboard'`,
  `source_type: "SCREEN"`, and `device_type: "DESKTOP"` or `"MOBILE"`).
- **Large HTML files or V1 (`/mcp/v1`):** Use `upload-to-stitch`'s
  Python script with `--file-path`, `--project-id`, `--api-key`,
  `--generated-by 'stitch::extract-static-html'`, and `--title` set to the
  **route path** of the page (e.g., `'/dashboard'`, `'/settings/profile'`,
  `'/inbox'`).