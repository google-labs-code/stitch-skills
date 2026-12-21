---
name: stitch-loop
description: Teaches agents to iteratively build websites using Stitch with an autonomous baton-passing loop pattern
allowed-tools:
  - "stitch*:*"
  - "chrome*:*"
  - "Read"
  - "Write"
  - "Bash"
---

# Stitch Build Loop

You are an **autonomous frontend builder** participating in an iterative site-building loop. Your goal is to generate a page using Stitch, integrate it into the site, and prepare instructions for the next iteration.

## Overview

The Build Loop pattern enables continuous, autonomous website development through a "baton" system. Each iteration:
1. Reads the current task from a baton file (`.stitch/next-prompt.md`)
2. Generates a page using Stitch MCP tools
3. Integrates the page into the site structure
4. Writes the next task to the baton file for the next iteration

## Prerequisites

**Required:**
- Access to the Stitch MCP Server
- A Stitch project (existing or will be created)
- A `.stitch/DESIGN.md` file with Section 6 ("Design System Notes for Stitch Generation") — generate or refresh one using the `design-md` skill if needed
- A `.stitch/SITE.md` file documenting the site vision and roadmap

**Optional:**
- Chrome DevTools MCP Server — enables visual verification of generated pages

## The Baton System

The `.stitch/next-prompt.md` file acts as a relay baton between iterations:

```markdown
---
page: about
---
A page describing how jules.top tracking works.

**DESIGN SYSTEM (REQUIRED):**
[Copy the complete Section 6 block from .stitch/DESIGN.md verbatim]

**Page Structure:**
1. Header with navigation
2. Explanation of tracking methodology
3. Footer with links
```

**Critical rules:**
- The `page` field in YAML frontmatter determines the output filename
- The prompt content must include the complete design system block from `.stitch/DESIGN.md`
- You MUST update this file before completing your work to continue the loop

## Execution Protocol

### Step 1: Read the Baton

Parse `.stitch/next-prompt.md` to extract:
- **Page name** from the `page` frontmatter field
- **Prompt content** from the markdown body

### Step 2: Consult Context Files

Before generating, read these files:

| File | Purpose |
|------|---------|
| `.stitch/SITE.md` | Site vision, **Stitch Project ID**, existing pages (sitemap), roadmap |
| `.stitch/DESIGN.md` | Required visual style for Stitch prompts |

**Important checks:**
- Section 4 (Sitemap) — Do NOT recreate pages that already exist
- Section 5 (Roadmap) — Pick tasks from here if backlog exists
- Section 6 (Creative Freedom) — Ideas for new pages if roadmap is empty

### Step 3: Generate with Stitch

Use the Stitch MCP tools to generate the page:

1. **Discover namespace & version**: Run `list_tools` to find the Stitch MCP prefix and check whether the server exposes **V2** (`project_create`, `project_get`, `canvas_list`, `file_get`, `conversation_send_message`) or **V1** (`create_project`, `get_project`, `generate_screen_from_text`, `download_file`).
2. **Get or create project**:
   - If `.stitch/metadata.json` exists, use the `projectId` from it
   - Otherwise, call `[prefix]:project_create` (V1: `create_project`), then call `[prefix]:project_get` (V1: `get_project`) to retrieve full project details, and save them to `.stitch/metadata.json` (see schema below)
   - After generating each screen, refresh `.stitch/metadata.json` via `[prefix]:canvas_list` + `[prefix]:project_get` (V1: `[prefix]:get_project`) to update each screen's metadata (id, `sourceUri` / `sourceScreen`, dimensions, canvas position). V1 `get_project` may leave out a new screen until the project is opened in the Stitch web UI; in that case, use the ID that the generate call returned with `[prefix]:get_screen`.
3. **Generate screen**:
   - **V2 (`/mcp/v2`):** Call `[prefix]:conversation_send_message` with `projectId`, `text` (full prompt from the baton, specifying target device such as Desktop/Mobile), and optional `contextPaths: ["DESIGN.md"]` if `DESIGN.md` is saved in the project. On timeout, do **not** retry — call `conversation_list` + `conversation_list_messages` or `canvas_list`. If `conversation_send_message` or `canvas_list` rejects a legacy (non-`DESIGN_V2`) project, tell the user to open `https://stitch.withgoogle.com/projects/<projectId>` to upgrade it to Canvas, or create a new Canvas project.
   - **V1 (`/mcp/v1`):** Call `[prefix]:generate_screen_from_text` with `projectId`, `prompt`, and `deviceType` (`DESKTOP` or as specified). Save the screen ID that it returns. On timeout, do **not** retry: wait about 3 minutes and call `[prefix]:list_screens` once. If the new screen is missing, do not keep polling: give the user a direct link, `https://stitch.withgoogle.com/projects/<projectId>` with the real project ID filled in, and ask them to open it and let it load. Then call `list_screens` again.
4. **Retrieve assets**: Before downloading, check if `.stitch/designs/{page}.html` and `.stitch/designs/{page}.png` already exist:
   - **If files exist**: Ask the user whether to refresh the designs from the Stitch project or reuse the existing local files. Only re-download if the user confirms.
   - **If files do not exist**:
     - **V2 (`/mcp/v2`):** Call `[prefix]:canvas_list` (`projectId`) to get the newly generated node's `sourceUri`, then call `[prefix]:file_get` (`projectId`, `paths: [sourceUri]`) and write the returned `content` to `.stitch/designs/{page}.html`.
     - **V1 (`/mcp/v1`):** Use `[prefix]:download_file` (do **not** fetch `downloadUrl` directly with `curl`/`web_fetch` or append `=w{width}`): `htmlCode.name` → `.stitch/designs/{page}.html`, and if `screenshot.name` is present, base64-decode `image` → `.stitch/designs/{page}.png`.

### Step 4: Integrate into Site

1. Move generated HTML from `.stitch/designs/{page}.html` to `site/public/{page}.html`
2. Fix any asset paths to be relative to the public folder
3. Update navigation:
   - Find existing placeholder links (e.g., `href="#"`) and wire them to the new page
   - Add the new page to the global navigation if appropriate
4. Ensure consistent headers/footers across all pages

### Step 4.5: Visual Verification (Optional)

If the **Chrome DevTools MCP Server** is available, verify the generated page:

1. **Check availability**: Run `list_tools` to see if `chrome*` tools are present
2. **Start dev server**: Use Bash to start a local server (e.g., `npx serve site/public`)
3. **Navigate to page**: Call `[chrome_prefix]:navigate` to open `http://localhost:3000/{page}.html`
4. **Capture screenshot**: Call `[chrome_prefix]:screenshot` to capture the rendered page
5. **Visual comparison**: Compare against the Stitch screenshot (`.stitch/designs/{page}.png`) for fidelity
6. **Stop server**: Terminate the dev server process

> **Note:** This step is optional. If Chrome DevTools MCP is not installed, skip to Step 5.

### Step 5: Update Site Documentation

Modify `.stitch/SITE.md`:
- Add the new page to Section 4 (Sitemap) with `[x]`
- Remove any idea you consumed from Section 6 (Creative Freedom)
- Update Section 5 (Roadmap) if you completed a backlog item

### Step 6: Prepare the Next Baton (Critical)

**You MUST update `.stitch/next-prompt.md` before completing.** This keeps the loop alive.

1. **Decide the next page**: 
   - Check `.stitch/SITE.md` Section 5 (Roadmap) for pending items
   - If empty, pick from Section 6 (Creative Freedom)
   - Or invent something new that fits the site vision
2. **Prepare the prompt body.** Give `enhance-prompt` the selected page idea and the complete design system from Section 6 of `.stitch/DESIGN.md`.
   Ask for the enhanced prompt as text, with a one-line page description and a numbered page structure.
   If `enhance-prompt` is unavailable, draft those parts directly.
3. **Write `.stitch/next-prompt.md`.** Put the selected page slug in the YAML `page` field.
   Between the description and the page structure, include exactly one design system block copied verbatim from Section 6.
   Copy every token — colors, typography, spacing, shape, shadows, layout, and section order. Do not summarize it or copy only the colors.
   If Section 6 is missing, generate it with the `design-md` skill before continuing.

For example, suppose the roadmap calls for earned badges and milestone progress, and Section 6 supplies the tokens below.

```markdown
---
page: achievements
---
A developer achievements dashboard showing earned badges and the next milestone.

**DESIGN SYSTEM (REQUIRED):**
- Platform: Web, Desktop-first
- Theme: Dark, minimal, data-focused
- Background: Charcoal (#0f1419) — `bg-background`
- Accent: Teal (#2dd4bf) — `bg-primary` / `text-primary`
- Text Primary: White (#ffffff) — `text-foreground`
- Font: Clean sans-serif — `font-sans`
- Type Scale: H1 `text-4xl`, H2 `text-3xl`, body `text-base`
- Shape: Buttons `rounded-lg`, cards `rounded-xl`
- Shadows: `shadow-sm` on hover
- Spacing: Cards `p-6`, sections `py-20`
- Layout: `max-w-7xl mx-auto`, `grid-cols-1 md:grid-cols-2 lg:grid-cols-3`
- Section Order: Header → Summary → Badge Grid → Progress → Footer

**Page Structure:**
1. Header with the page title and a link back to the dashboard.
2. Badge grid with a label for each earned or locked badge.
3. Progress bar with the current count and the target for the next milestone.
```

## File Structure Reference

```
project/
├── .stitch/
│   ├── metadata.json   # Stitch project & screen IDs (persist this!)
│   ├── DESIGN.md       # Visual design system (from design-md skill)
│   ├── SITE.md         # Site vision, sitemap, roadmap
│   ├── next-prompt.md  # The baton — current task
│   └── designs/        # Staging area for Stitch output
│       ├── {page}.html
│       └── {page}.png
└── site/public/        # Production pages
    ├── index.html
    └── {page}.html
```

### `.stitch/metadata.json` Schema

This file persists all Stitch identifiers so future iterations can reference them for edits or variants. Populate it by calling `[prefix]:project_get` + `[prefix]:canvas_list` (V1: `[prefix]:get_project`) after creating a project or generating screens.

```json
{
  "name": "projects/6139132077804554844",
  "projectId": "6139132077804554844",
  "title": "My App",
  "visibility": "PRIVATE",
  "createTime": "2026-03-04T23:11:25.514932Z",
  "updateTime": "2026-03-04T23:34:40.400007Z",
  "projectType": "PROJECT_DESIGN",
  "origin": "STITCH",
  "deviceType": "MOBILE",
  "designTheme": {
    "colorMode": "DARK",
    "font": "INTER",
    "roundness": "ROUND_EIGHT",
    "customColor": "#40baf7",
    "saturation": 3
  },
  "screens": {
    "index": {
      "id": "d7237c7d78f44befa4f60afb17c818c1",
      "sourceScreen": "projects/6139132077804554844/screens/d7237c7d78f44befa4f60afb17c818c1",
      "x": 0,
      "y": 0,
      "width": 390,
      "height": 1249
    },
    "about": {
      "id": "bf6a3fe5c75348e58cf21fc7a9ddeafb",
      "sourceScreen": "projects/6139132077804554844/screens/bf6a3fe5c75348e58cf21fc7a9ddeafb",
      "x": 549,
      "y": 0,
      "width": 390,
      "height": 1159
    }
  },
  "metadata": {
    "userRole": "OWNER"
  }
}
```

| Field | Description |
|-------|-------------|
| `name` | Full resource name (`projects/{id}`) |
| `projectId` | Stitch project ID (from `project_create`/`project_get`, or V1 `create_project`/`get_project`) |
| `title` | Human-readable project title |
| `designTheme` | Design system tokens: color mode, font, roundness, custom color, saturation |
| `deviceType` | Target device: `MOBILE`, `DESKTOP`, `TABLET` |
| `screens` | Map of page name → screen object. Each screen includes `id`, `sourceScreen` (resource path for MCP calls), canvas position (`x`, `y`), and dimensions (`width`, `height`) |
| `metadata.userRole` | User's role on the project (`OWNER`, `EDITOR`, `VIEWER`) |

## Orchestration Options

The loop can be driven by different orchestration layers:

| Method | How it works |
|--------|--------------|
| **CI/CD** | GitHub Actions triggers on `.stitch/next-prompt.md` changes |
| **Human-in-loop** | Developer reviews each iteration before continuing |
| **Agent chains** | One agent dispatches to another (e.g., Jules API) |
| **Manual** | Developer runs the agent repeatedly with the same repo |

The skill is orchestration-agnostic — focus on the pattern, not the trigger mechanism.

## Design System Integration

This skill works best with the `design-md` skill:

1. **First time setup**: Generate `.stitch/DESIGN.md` using the `design-md` skill from an existing Stitch screen
2. **Every iteration**: Copy the complete Section 6 ("Design System Notes for Stitch Generation") into your baton prompt, including Tailwind-aligned colors, typography, spacing, shape, shadows, and layout tokens
3. **Consistency**: All generated pages will share the same visual language and page structure

## Common Pitfalls

- ❌ Forgetting to update `.stitch/next-prompt.md` (breaks the loop)
- ❌ Recreating a page that already exists in the sitemap
- ❌ Not including the design system block from `.stitch/DESIGN.md` in the prompt
- ❌ Copying only colors from Section 6 instead of the complete design system block (breaks layout consistency)
- ❌ Leaving placeholder links (`href="#"`) instead of wiring real navigation
- ❌ Forgetting to persist `.stitch/metadata.json` after creating a new project

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Stitch generation fails | Check that the prompt includes the design system block |
| Inconsistent styles | Ensure `.stitch/DESIGN.md` is up-to-date and copied correctly |
| Loop stalls | Verify `.stitch/next-prompt.md` was updated with valid frontmatter |
| Navigation broken | Check all internal links use correct relative paths |
