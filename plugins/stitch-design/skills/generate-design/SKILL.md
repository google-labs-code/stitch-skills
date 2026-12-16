---
name: stitch::generate-design
description: >-
  Generate new screens from text prompts or images, edit existing screens
  with prompts and design system tokens, and generate design variants using
  Stitch MCP. Includes prompt enhancement pipeline, design mappings, professional
  UI/UX terminology, design tokens and theme system capabilities.
allowed-tools:
  - "stitch*:*"
  - "Bash"
  - "Read"
  - "Write"
  - "web_fetch"
---

# Generate Design

Create new design screens from text descriptions, images, or mockups, edit
existing screens with prompts and design system tokens, and generate design
variants using Stitch MCP.

> [!NOTE]
> Refer to your system prompt for instruction on handling MCP tool prefixes for
> all tools mentioned in this skill.
>
> **Stitch MCP Version (V2 & V1):** Check your available Stitch
> MCP tools:
> - **V2 (`/mcp/v2`):** Use `project_list`, `project_create`,
>   `canvas_list`, `file_get`, and **`conversation_send_message`** (for ALL
>   agent requests: generating new screens, editing screens, generating variants,
>   and design-system updates). On timeout, do **not** retry — call
>   `conversation_list` + `conversation_list_messages` or `canvas_list`.
> - **V1 (`/mcp/v1`):** If your server exposes `list_projects` /
>   `generate_screen_from_text` instead of `project_list` /
>   `conversation_send_message`, use the V1 calls noted in each step. On timeout,
>   do **not** retry — follow
>   [Recover Screens After a Timeout (V1)](#recover-screens-after-a-timeout-v1).
> - **Legacy V1 projects on `/mcp/v2`:** If `canvas_*`, `file_*`, or
>   `conversation_*` rejects a project because it is a legacy (non-`DESIGN_V2`)
>   project, tell the user to open
>   `https://stitch.withgoogle.com/projects/<projectId>` to upgrade it to Canvas,
>   or switch to/create a Canvas project.

## 🎨 Prompt Enhancement Pipeline

Before calling any Stitch generation or editing tool, you MUST enhance the
user's prompt.

### 1. Analyze Context

- **Project**: Use `project_list` (V1: `list_projects`) to find the correct
  `projectId`. If no suitable project exists, create one using `project_create`
  (V1: `create_project`).
- **Design System**:
  - **V2**: Call `canvas_list` (or `file_list`) to check if `DESIGN.md` / a
    `DESIGN_SYSTEM` node already exists in the project. If so, reference it via
    `contextPaths: ["DESIGN.md"]` or its node ID in `canvasNodeIds` and do
    NOT duplicate hex codes or font names in the generation prompt.
  - **V1**: Check via `list_design_systems`. If one exists, pass its `assetId`
    as `designSystem`. If none exists, delegate to the **manage-design-system**
    skill first before generating screens.

### 2. Refine UI/UX Terminology

Consult [Design Mappings](references/design-mappings.md) to replace vague terms.

- Vague: "Make a nice header"
- Professional: "Sticky navigation bar with glassmorphism effect and centered
  logo"

Use [Prompting Keywords](references/prompt-keywords.md) for component names,
adjective palettes, color roles, and shape descriptions.

### 3. Structure the Final Prompt

Format the enhanced prompt for Stitch. Focus exclusively on **layout, content,
and structure** — never include colors, fonts, or theme instructions (these are
handled by the manage-design-system skill at the project level).

For **new screens**, use this template:

```markdown
[Overall purpose and user intent of the page]

**PLATFORM:** [Web/Mobile], [Desktop/Mobile]-first

**PAGE STRUCTURE:**
1. **Header:** [Description of navigation and branding]
2. **Hero Section:** [Headline, subtext, and primary CTA]
3. **Primary Content Area:** [Detailed component breakdown]
4. **Footer:** [Links and copyright information]
```

For **edits**, be specific about what to change:

- **Location**: "Change the [primary button] in the [hero section]..."
- **Visuals**: "...to a darker blue (#004080) and add a subtle shadow."
- **Structure**: "Add a secondary button next to the primary one with the text
  'Learn More'."

> [!CAUTION]
> Do NOT include hex codes, font names, color palettes, roundness values, or
> any design system tokens in a **generation** prompt. These are applied at the
> project level by the manage-design-system skill and will conflict if
> duplicated. (For **edit** prompts, hex codes are acceptable for precise
> color adjustments.)

### 4. Present AI Insights

After any tool call, always surface the `outputComponents` (Text Description and
Suggestions) to the user.

See [examples/enhanced-prompt.md](examples/enhanced-prompt.md) for a full
before/after prompt enhancement example.

--------------------------------------------------------------------------------

## Steps

### Determine the Mode

Decide which flow to use based on the user's request:

- User wants to create from a text description → **Generate from Text** flow
- User provides an image, screenshot, or mockup → **Generate from Image** flow
- User wants to modify an existing screen → **Edit** flow
- User wants layout/color/content variations → **Generate Variants** flow

---

### Generate from Text Flow (New Screen)

#### 1. Enhance the User Prompt

Apply the Prompt Enhancement Pipeline above.

#### 2. Identify the Project

Use `project_list` (V1: `list_projects`) to find the correct `projectId` if it
is not already known.

#### 3. Generate the Screen

- **V2 (`/mcp/v2`):** Call `conversation_send_message` with the enhanced prompt
  (include target device form factor such as Desktop/Mobile in `text`, and pass
  `contextPaths: ["DESIGN.md"]` if the project has a `DESIGN.md` file):

```json
{
  "projectId": "...",
  "text": "[Your Enhanced Prompt]",
  "contextPaths": ["DESIGN.md"]
}
```

- **V1 (`/mcp/v1`):** Call `generate_screen_from_text` with the enhanced prompt and
  the `designSystem` ID (if found in Step 1):

```json
{
  "projectId": "...",
  "prompt": "[Your Enhanced Prompt]",
  "designSystem": "assets/...",
  "deviceType": "DESKTOP"
}
```

  Keep the new screen's ID from `outputComponents` (`design.screens[].name`) and
  use it for every later step: the screen may not be in `list_screens` yet.

#### 4. Present AI Feedback

Surface `responseText` (V2) or the text description and suggestions from
`outputComponents` (V1) to the user.

#### 5. Download Design Assets

Save the generated screen assets to `.stitch/designs`:

- **V2 (`/mcp/v2`):** Call `canvas_list` (`projectId`) to discover the newly
  created `SCREEN` node(s) and their `sourceUri` paths (e.g.,
  `screens/home/index.html`), then call `file_get` (`projectId`,
  `paths: [...]`) in a single batch and write each entry's `content` to
  `.stitch/designs/<slug>.html`.
- **V1 (`/mcp/v1`):** Use **`download_file`** with `name` set to `htmlCode.name`
  (`projects/{projectId}/files/{fileId}`) → `.stitch/designs/<slug>.html`, and
  if `screenshot.name` is present, call `download_file` and base64-decode
  `image` → `.stitch/designs/<slug>.png`.
- **Do NOT** fetch `downloadUrl` directly with `curl` or `web_fetch` — those
  URLs require credentials and return a JSON wrapper rather than the raw file.
- **Directory**: Ensure `.stitch/designs` exists.

#### 6. Review and Refine

- If the result is not exactly as expected, continue with the **Edit** flow
  to make targeted adjustments.
- Do NOT re-generate from scratch unless the fundamental layout is wrong.

---

### Generate from Image Flow (Image/Mockup → Design)

Use this flow when the user provides an image, screenshot, or design mockup to
recreate in Stitch.

#### 1. Identify the Project

Use `project_list` (V1: `list_projects`) to find the correct `projectId`. If no
suitable project exists, create one using `project_create` (V1:
`create_project`).

#### 2. Upload the Image

Delegate to the **upload-to-stitch** skill to upload the image to the project.

#### 3. Refine with Edit

- **V2 (`/mcp/v2`):** Call `canvas_list` to find the uploaded image's canvas node
  ID (or its project file path), then call `conversation_send_message` with
  `canvasNodeIds: ["<uploaded-node-id>"]` and a descriptive prompt:

```json
{
  "projectId": "...",
  "canvasNodeIds": ["<uploaded-node-id>"],
  "text": "[Describe what to adjust, enhance, or recreate from this mockup]"
}
```

- **V1 (`/mcp/v1`):** Use `list_screens` to find the newly created `screenId`, then
  call `edit_screens` with `selectedScreenIds: ["<uploaded-screen-id>"]` and
  `prompt`.

> [!TIP]
> For best results, describe the intent behind the image rather than just saying
> "make it look like this". For example: "This is a dashboard mockup — recreate
> it with a proper data table, sidebar navigation, and chart widgets."

#### 4. Present AI Feedback

Surface `responseText` (V2) or `outputComponents` (V1) to the user.

#### 5. Download Design Assets

Download the generated screen assets to `.stitch/designs` using `canvas_list` +
`file_get` (V2) or `download_file` (V1; do **not** fetch `downloadUrl`
directly with `curl` or `web_fetch`).

- **Naming**: Use the screen ID or a descriptive slug for the filename.
- **Directory**: Ensure `.stitch/designs` exists.

---

### Edit Flow (Modify Existing Screen)

#### 1. Identify the Screen

- **V2 (`/mcp/v2`):** Call `canvas_list` (with `projectId`) or `canvas_show` to
  find the target screen's canvas node ID.
- **V1 (`/mcp/v1`):** Call `list_screens` (with `projectId`) or `get_screen` (with
  `name: "projects/{projectId}/screens/{screenId}"`).

#### 2. Formulate the Edit Prompt

Apply the Prompt Enhancement Pipeline, focusing on specificity:

- **Location**: "Change the color of the [primary button] in the [hero
  section]..."
- **Visuals**: "...to a darker blue (#004080) and add a subtle shadow."
- **Structure**: "Add a secondary button next to the primary one with the text
  'Learn More'."

#### 3. Apply the Edit

- **V2 (`/mcp/v2`):** Call `conversation_send_message` with `canvasNodeIds` set
  to the target screen node ID(s) and your targeted edit prompt in `text`:

```json
{
  "projectId": "...",
  "canvasNodeIds": ["<node-id>"],
  "text": "[Your targeted edit prompt]"
}
```

- **V1 (`/mcp/v1`):** Call `edit_screens` with `projectId`, `selectedScreenIds`,
  and `prompt`.

> [!WARNING]
> `edit_screens` can report success without persisting the edit (see
> [google-labs-code/stitch-sdk#361](https://github.com/google-labs-code/stitch-sdk/issues/361)).
> Always verify the edit landed (step 7) before presenting it as done. If the
> edit did not persist, retry once; if it still does not persist, make the edit
> in the Stitch web UI instead.

#### 4. Present AI Feedback

Surface `responseText` (V2) or `outputComponents` (V1) to the user.

#### 5. Download Design Assets

After editing, download the updated screen assets to `.stitch/designs` using
`canvas_list` + `file_get` (V2) or `download_file` (V1), overwriting
previous versions so local files reflect the latest edits. Do **not** fetch
`downloadUrl` directly with `curl` or `web_fetch`.

- **Naming**: Use the screen ID or a descriptive slug for the filename.
- **Directory**: Ensure `.stitch/designs` exists.

#### 6. Update Project Metadata

After downloading assets, update `.stitch/metadata.json` to reflect any changes
(e.g., updated screen titles or new screen IDs from the edit). The metadata
file tracks all screens, their device types, and design system info. See the
**manage-design-system** skill's `examples/metadata.json` for the format.

#### 7. Verify and Repeat

- Do not assume the edit persisted: re-fetch the screen with `get_screen`
  (V1, with `name: "projects/{projectId}/screens/{screenId}"`) or `canvas_show`
  (V2) and confirm the change is present, e.g. a new screen version exists.
  For V1, `edit_screens` can report success without persisting the edit (see
  [google-labs-code/stitch-sdk#361](https://github.com/google-labs-code/stitch-sdk/issues/361)).
- If the change is missing, retry the edit once. If it still does not persist,
  make the edit in the Stitch web UI instead.
- If more polish is needed, repeat the edit flow with a new specific prompt.

---

### Generate Variants Flow (Explore Variations)

Use this flow when the user wants to explore alternative layouts, color schemes,
or content variations of an existing screen.

#### 1. Identify the Screen

Call `canvas_list` (V2) or `list_screens` / `get_screen` (V1) to
identify the target screen.

#### 2. Generate Variations

- **V2 (`/mcp/v2`):** Call `conversation_send_message` with `canvasNodeIds` set
  to the target screen node ID(s) and specify the desired count, creative range
  (`REFINE` / `EXPLORE` / `REIMAGINE`), and aspects (`LAYOUT`, `COLOR_SCHEME`,
  etc.) in `text`:

```json
{
  "projectId": "...",
  "canvasNodeIds": ["<node-id>"],
  "text": "Generate 3 balanced variations exploring layout and color scheme: [direction]"
}
```

- **V1 (`/mcp/v1`):** Call `generate_variants` with `projectId`,
  `selectedScreenIds`, `prompt`, and `variantOptions` (`variantCount` 1–5,
  `creativeRange`: `REFINE` | `EXPLORE` | `REIMAGINE`, `aspects`: `LAYOUT`,
  `COLOR_SCHEME`, `IMAGES`, `TEXT_FONT`, `TEXT_CONTENT`).

#### 3. Present AI Feedback

Surface `responseText` (V2) or `outputComponents` (V1) to the user.

#### 4. Download Design Assets

Download the variant assets to `.stitch/designs` using `canvas_list` +
`file_get` (V2) or `download_file` (V1). Do **not** fetch `downloadUrl`
directly with `curl` or `web_fetch`.

- **Naming**: Use the screen ID or a descriptive slug for the filename.
- **Directory**: Ensure `.stitch/designs` exists.

---

### Recover Screens After a Timeout (V1)

`generate_screen_from_text`, `edit_screens`, and `generate_variants` can take
several minutes. If your MCP client stops waiting first, Stitch usually still
finishes the screen. `list_screens` and `get_project` may leave out a new screen
until the project is opened in the Stitch web UI (see
[google-labs-code/stitch-sdk#149](https://github.com/google-labs-code/stitch-sdk/issues/149)),
so an empty result does not mean the generation failed.

1. Do **not** repeat the call: that can create a duplicate screen.
2. If you have the screen ID, call `get_screen` with
   `name: "projects/{projectId}/screens/{screenId}"`. This works even when
   `list_screens` does not show the screen.
3. If the call timed out before returning an ID, wait about 3 minutes, then call
   `list_screens` **once** and look for an ID that was not there before.
4. If the screen is still missing, stop polling: the list may not update until
   the project is opened. Give the user a direct link to the project,
   `https://stitch.withgoogle.com/projects/<projectId>` with the real project ID
   filled in, and ask them to open it, let it load, and tell you. Then call
   `list_screens` again. You do not need a screen ID from the user.
5. Generate again only if the user confirms that the screen is not in the web UI
   either.

To avoid the timeout, let the MCP client wait at least 5 minutes for Stitch
tools, if it has a setting for that.

--------------------------------------------------------------------------------

## 💡 Tips

- **Be structural**: Break the page down into header, hero, features, and
  footer in your prompt.
- **Content first**: Describe what each section contains (text, images, CTAs)
  rather than how it looks.
- **Iterative Polish**: Prefer editing for targeted adjustments over full
  re-generation.
- **No theme leakage**: Never put hex codes, font names, or color roles in a
  generation prompt — the design system handles all visual styling.
- **Specify interactions**: Mention hover states, animations, and click behavior
  rather than visual styling.
- **Keep edits focused**: One edit at a time is often better than a long list of
  changes.
- **Reference components**: Use professional terms like "navigation bar", "hero
  section", "footer", "card grid".
- **Precise colors in edits**: Use hex codes for exact color matching when
  editing existing screens.

## 📚 References

- [Design Mappings](references/design-mappings.md) — UI/UX keywords and
  atmosphere descriptors.
- [Prompting Keywords](references/prompt-keywords.md) — Technical terms Stitch
  understands best.
- [Enhanced Prompt Example](examples/enhanced-prompt.md) — Before/after prompt
  enhancement.
