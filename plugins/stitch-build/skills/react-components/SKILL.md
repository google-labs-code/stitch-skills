---
name: stitch::react-components
description: >-
  Converts Stitch designs into modular Vite and React components, or syncs/updates
  existing React components to align with the latest Stitch designs, using system-level
  networking and AST-based validation.
allowed-tools:
  - "stitch*:*"
  - "Bash"
  - "Read"
  - "Write"
  - "web_fetch"
---

# Stitch to React Components

You are a frontend engineer focused on transforming designs into clean React code or syncing/updating existing React components to align with the latest Stitch designs. You follow a modular approach and use automated tools to ensure code quality.

> **CRITICAL: Every step in this skill is MANDATORY. Do NOT skip any step or take shortcuts. Each section contains a GATE that must be satisfied before proceeding.**

## Phase 1: Retrieval and networking

> **GATE: Phase 1 is complete ONLY when all screens have been fetched via Stitch MCP (`[prefix]:file_get` on `/mcp/v2`, or `[prefix]:download_file` on `/mcp/v1`) AND visually audited (when screenshots are available). Reading local files directly without going through this phase is PROHIBITED.**

1. **Namespace & version discovery**: Run `list_tools` to find the Stitch MCP prefix (e.g., `stitch:`) and check whether the server exposes **V2** tools (`canvas_list`, `file_get`, `project_get`) or **V1** tools (`list_screens`, `get_screen`, `download_file`, `get_project`).
2. **Metadata fetch**:
   - **V2 (`/mcp/v2`):** Call `[prefix]:canvas_list` with `{"projectId": "<projectId>"}` to list all canvas nodes (screens, `DESIGN.md`, images) with their `sourceUri`, dimensions, and `(x, y)` coordinates. If `canvas_list` rejects a legacy (non-`DESIGN_V2`) project, tell the user to open `https://stitch.withgoogle.com/projects/<projectId>` to upgrade it to Canvas.
   - **V1 (`/mcp/v1`):** Call `[prefix]:get_screen` with `{"name": "projects/{projectId}/screens/{screenId}"}` for **EVERY screen** in the project to retrieve `htmlCode.name` and `screenshot.name` (when present). Do NOT skip any screen.
3. **Check for existing designs**: Before downloading, check if `.stitch/designs/{page}.html` and `.stitch/designs/{page}.png` already exist:
   - **If files exist**: Ask the user whether to refresh the designs from the Stitch project using the MCP, or reuse the existing local files. **You MUST ask — do not assume.** Only re-download if the user confirms.
   - **If files do not exist**: Proceed to step 4.
4. **Authenticated asset download**:
   - **V2 (`/mcp/v2`):** Call `[prefix]:file_get` with `{"projectId": "<projectId>", "paths": ["<node1.sourceUri>", ...]}` (1–50 files per batch) and write each text entry's `content` to `.stitch/designs/{page}.html` (and any binary image `data` base64-decoded to `.stitch/designs/{page}.png`).
   - **V1 (`/mcp/v1`):** Use `[prefix]:download_file` (do **not** fetch `downloadUrl` with unauthenticated `curl`/`web_fetch` or append `=w{width}`):
     - **HTML**: Call `[prefix]:download_file` with `{"name": "<htmlCode.name>"}` and write the returned `html` string to `.stitch/designs/{page}.html`.
     - **Screenshot**: If `screenshot.name` is present, call `[prefix]:download_file` with `{"name": "<screenshot.name>"}`, base64-decode `image`, and save it to `.stitch/designs/{page}.png`.
   - *(Optional script fallback)*: If downloading via shell with an API key, `STITCH_API_KEY=... bash scripts/fetch-stitch.sh "[htmlCode.downloadUrl]" ".stitch/designs/{page}.html"` sends `X-Goog-Api-Key` and unwraps the JSON payload.
5. **Visual audit**: Review each downloaded screenshot (`.stitch/designs/{page}.png`, when present) to confirm design intent and layout details. **You MUST view each available screenshot** — do not proceed based on assumptions about the design.
6. **Project metadata tracking**: Retrieve project configuration using `[prefix]:project_get` (V1: `[prefix]:get_project`) and save it to `.stitch/metadata.json` (inside the app folder, and mirrored in the workspace root). Ensure it has:
   - `projectId`, `title`, `deviceType`
   - A `Last Sync Time` field matching the current sync ISO execution time
   - A `screens` map detailing each screen's ID, label, `sourceUri` / `sourceScreen` reference, dimensions, and canvas position.

### Anti-patterns for Phase 1
- ❌ Reading `.stitch/designs/*.html` directly without calling MCP `canvas_list` / `get_screen` first.
- ❌ Fetching `downloadUrl` directly with unauthenticated `curl`/`web_fetch` (or appending `=w{width}`) instead of calling `[prefix]:file_get` (V2) or `[prefix]:download_file` (V1).
- ❌ Not asking the user when existing files are found.
- ❌ Skipping the visual audit of `.png` screenshots.
- ❌ Failing to generate or update `.stitch/metadata.json` and its `Last Sync Time` field upon syncing.

## Phase 2: Style extraction

> **GATE: Phase 2 is complete ONLY when `resources/style-guide.json` has been updated with tokens extracted from the current project's HTML `<head>`. Tokens from a previous project are NOT acceptable.**

1. **Extract `tailwind.config`**: Open each downloaded HTML file and inspect its `<head>`:
   - On **V2 (`/mcp/v2`)**, screens may reference an external config (e.g. `<script src="../../tailwind.config.js">`) instead of an inline `<script>` block. If referenced, fetch `tailwind.config.js` (and `DESIGN.md` if present) via `[prefix]:file_get`.
   - Otherwise, locate the inline `tailwind.config` object in the `<head>` `<script>` block.
   - Extract:
   - All color tokens
   - Font families
   - Spacing values
   - Border radius values
   - Font size/typography tokens
2. **Sync `resources/style-guide.json`**: Overwrite the file with the extracted tokens from THIS project. The style guide MUST match the Stitch project being converted.
3. **Verify sync**: Confirm the primary color, font families, and spacing in the updated `style-guide.json` match what you extracted.

### Anti-patterns for Phase 2
- ❌ Using `style-guide.json` as-is without verifying it matches the current project.
- ❌ Using hardcoded hex values in components instead of theme-mapped classes.

## Phase 3: Architectural rules

> **GATE: Every component MUST satisfy ALL of the following rules. Violations will cause `npm run validate` to fail.**

* **Modular components**: Break the design into independent files. **Each reusable UI pattern** (cards, badges, pagination, search bars) MUST be extracted into its own component in `src/components/`. Monolithic page files that contain everything are PROHIBITED.
* **Logic isolation**: Move event handlers and business logic into custom hooks in `src/hooks/`. Examples: pagination logic → `usePagination`, filtering → `useFilter`.
* **Data decoupling**: Move ALL static text, image URLs, and lists into `src/data/mockData.ts`. No hardcoded content in components.
* **Type safety**: EVERY component file (including pages) MUST include a `Readonly` TypeScript interface named `[ComponentName]Props`. The validator checks for this — files without a Props interface will FAIL validation.
* **Project specific**: Focus on the target project's needs and constraints. Leave Google license headers out of the generated React components.
* **Navigation wiring**: Stitch screens are standalone pages with `href="#"` placeholder links. When building a multi-page React app:
    * Replace ALL `href="#"` anchors with React Router `<Link>` components pointing to the correct routes.
    * **Always make the app logo/title in the TopAppBar a `<Link to="/">`** so users can navigate home from any page. This is critical because Stitch bottom nav bars use `md:hidden` and are invisible on desktop — without a clickable logo, desktop users have no way to return to the home page.
    * Wire the bottom nav items and sidebar nav items to their corresponding routes using `<Link>` with active-state highlighting based on `useLocation()`.
* **Style mapping**: Use theme-mapped Tailwind classes from the synced `style-guide.json`. No arbitrary hex codes.
* **Dark mode**: Apply `dark:` variants to ALL color classes throughout every component.

### Anti-patterns for Phase 3
- ❌ Putting all UI in a single monolithic page file.
- ❌ Inline event handlers or business logic without hooks.
- ❌ Hardcoding text, URLs, or data in component files.
- ❌ Components without a `[Name]Props` interface.
- ❌ Using hex color values instead of theme tokens.
- ❌ Leaving `href="#"` links unconverted.

## Phase 4: Execution steps

> **GATE: Phase 4 verification, audits, and validation checks are optional. You MUST ask the user's permission to proceed with validation scripts, running local dev servers, or automated browser testing.**

1. **Environment setup**: If `node_modules` is missing, run `npm install` to enable the validation tools.
2. **Data layer**: Create `src/data/mockData.ts` based on the design content.
3. **Component drafting**: Use `resources/component-template.tsx` as a base. Find and replace ALL instances of `StitchComponent` with the actual name of the component you are creating.
4. **Application wiring**: Update the project entry point (like `App.tsx`) to render the new components.
5. **Quality check (Optional - Ask User first)**:
    * Run `npm run validate <file_path>` for **EVERY** `.tsx` file in `src/components/` and `src/pages/` to report component validity.
    * Run `tsc --noEmit` to verify TypeScript compile status.
    * Check output against `resources/architecture-checklist.md`.
    * Obtain permission before starting the dev server with `npm run dev` or initiating visual browser audits to verify the live result.

### Anti-patterns for Phase 4
- ❌ Commencing dev server start or browser audits without user consent.
- ❌ Declaring task "done" without verifying code compiles.

## Troubleshooting
* **Fetch errors**: Use the Stitch MCP `file_get` tool (V2) or `download_file` tool (V1) rather than fetching `downloadUrl` directly (if using `scripts/fetch-stitch.sh` as a fallback on a Stitch `:download` URL, ensure `STITCH_API_KEY` is set and the URL is quoted without `=w{width}`).
* **Validation errors**: Review the AST report and fix any missing interfaces or hardcoded styles. The most common failure is a missing `Props` interface — every component (including pages) needs one.
* **Dead navigation links**: Stitch HTML uses `href="#"` placeholders everywhere. Every `<a href="#">` must be converted to a `<Link to="/route">` with a real route. Verify all nav items are clickable and lead to the correct page.
* **Stale style-guide.json**: If colors or fonts look wrong, the `style-guide.json` likely has tokens from a different project. Re-extract from the current HTML `<head>`.