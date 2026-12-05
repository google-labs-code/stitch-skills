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
> Use `project_list`, `project_create`, `canvas_list`, `file_get`, and
> **`conversation_send_message`** for all hosted design-agent requests
> (generating new screens, editing screens, generating variants, and applying
> `DESIGN.md`). On timeout, do **not** retry — call `conversation_list` +
> `conversation_list_messages` or `canvas_list`.

## 🎨 Prompt Enhancement Pipeline

Before calling any Stitch generation or editing tool, you MUST enhance the
user's prompt.

### 1. Analyze Context

- **Project**: Use `project_list` to find the correct `projectId`. If no
  suitable project exists, create one using `project_create`.
- **Design System**: Call `canvas_list` (or `file_list`) to check if
  `DESIGN.md` / a `DESIGN_SYSTEM` node already exists in the project. If so,
  reference it via `context_paths: ["DESIGN.md"]` or its node ID in
  `canvas_node_ids` and do NOT duplicate hex codes or font names in the
  generation prompt. If none exists, delegate to the **manage-design-system**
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

After any `conversation_send_message` call, always surface `responseText` to the
user.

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

Use `project_list` to find the correct `projectId` if it is not already known.

#### 3. Generate the Screen

Call `conversation_send_message` with the enhanced prompt (include target device
form factor such as Desktop/Mobile in `text`, and pass
`context_paths: ["DESIGN.md"]` if the project has a `DESIGN.md` file):

```json
{
  "project_id": "...",
  "text": "[Your Enhanced Prompt]",
  "context_paths": ["DESIGN.md"]
}
```

#### 4. Present AI Feedback

Surface `responseText` to the user.

#### 5. Download Design Assets

Save the generated screen assets to `.stitch/designs`:

- Call `canvas_list` (`project_id`) to discover the newly created `SCREEN`
  node(s) and their `sourceUri` paths (e.g., `screens/home/index.html`), then
  call `file_get` (`project_id`, `paths: [...]`) in a single batch and write
  each entry's `content` to `.stitch/designs/<slug>.html`.
- **Do NOT** fetch Stitch asset URLs directly with `curl` or `web_fetch`.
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

Use `project_list` to find the correct `projectId`. If no suitable project
exists, create one using `project_create`.

#### 2. Upload the Image

Delegate to the **upload-to-stitch** skill to upload the image to the project.

#### 3. Refine with Edit

Call `canvas_list` to find the uploaded image's canvas node ID (or its project
file path), then call `conversation_send_message` with
`canvas_node_ids: ["<uploaded-node-id>"]` and a descriptive prompt:

```json
{
  "project_id": "...",
  "canvas_node_ids": ["<uploaded-node-id>"],
  "text": "[Describe what to adjust, enhance, or recreate from this mockup]"
}
```

> [!TIP]
> For best results, describe the intent behind the image rather than just saying
> "make it look like this". For example: "This is a dashboard mockup — recreate
> it with a proper data table, sidebar navigation, and chart widgets."

#### 4. Present AI Feedback

Surface `responseText` to the user.

#### 5. Download Design Assets

Download the generated screen assets to `.stitch/designs` using `canvas_list` +
`file_get` (do **not** fetch asset URLs directly with `curl` or `web_fetch`).

- **Naming**: Use the screen ID or a descriptive slug for the filename.
- **Directory**: Ensure `.stitch/designs` exists.

---

### Edit Flow (Modify Existing Screen)

#### 1. Identify the Screen

Call `canvas_list` (with `project_id`) or `canvas_show` to find the target
screen's canvas node ID.

#### 2. Formulate the Edit Prompt

Apply the Prompt Enhancement Pipeline, focusing on specificity:

- **Location**: "Change the color of the [primary button] in the [hero
  section]..."
- **Visuals**: "...to a darker blue (#004080) and add a subtle shadow."
- **Structure**: "Add a secondary button next to the primary one with the text
  'Learn More'."

#### 3. Apply the Edit

Call `conversation_send_message` with `canvas_node_ids` set to the target
screen node ID(s) and your targeted edit prompt in `text`:

```json
{
  "project_id": "...",
  "canvas_node_ids": ["<node-id>"],
  "text": "[Your targeted edit prompt]"
}
```

#### 4. Present AI Feedback

Surface `responseText` to the user.

#### 5. Download Design Assets

After editing, download the updated screen assets to `.stitch/designs` using
`canvas_list` + `file_get`, overwriting previous versions so local files reflect
the latest edits. Do **not** fetch asset URLs directly with `curl` or
`web_fetch`.

- **Naming**: Use the screen ID or a descriptive slug for the filename.
- **Directory**: Ensure `.stitch/designs` exists.

#### 6. Update Project Metadata

After downloading assets, update `.stitch/metadata.json` to reflect any changes
(e.g., updated screen titles or new screen IDs from the edit). The metadata
file tracks all screens, their device types, and design system info. See the
**manage-design-system** skill's `examples/metadata.json` for the format.

#### 7. Verify and Repeat

- Check the output screen to see if the changes were applied correctly.
- If more polish is needed, repeat the edit flow with a new specific prompt.

---

### Generate Variants Flow (Explore Variations)

Use this flow when the user wants to explore alternative layouts, color schemes,
or content variations of an existing screen.

#### 1. Identify the Screen

Call `canvas_list` to identify the target screen's canvas node ID.

#### 2. Generate Variations

Call `conversation_send_message` with `canvas_node_ids` set to the target
screen node ID(s) and specify the desired count, creative range
(`REFINE` / `EXPLORE` / `REIMAGINE`), and aspects (`LAYOUT`, `COLOR_SCHEME`,
etc.) in `text`:

```json
{
  "project_id": "...",
  "canvas_node_ids": ["<node-id>"],
  "text": "Generate 3 balanced variations exploring layout and color scheme: [direction]"
}
```

#### 3. Present AI Feedback

Surface `responseText` to the user.

#### 4. Download Design Assets

Download the variant assets to `.stitch/designs` using `canvas_list` +
`file_get`. Do **not** fetch asset URLs directly with `curl` or `web_fetch`.

- **Naming**: Use the screen ID or a descriptive slug for the filename.
- **Directory**: Ensure `.stitch/designs` exists.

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
