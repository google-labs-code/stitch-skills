---
name: stitch::manage-design-system
description: >-
  Manage design systems in Stitch using MCP tools. Includes retrieval of assets,
  creating/updating design systems in Stitch, and applying them to screens.
allowed-tools:
  - "stitch*:*"
  - "Bash"
  - "Read"
  - "Write"
  - "web_fetch"
---

# Design-System

Create a "source of truth" for your project's design language to ensure
consistency across all future screens.

> [!NOTE]
> Refer to your system prompt for instruction on handling MCP tool prefixes for
> all tools mentioned in this skill.

## 📥 Retrieval

To analyze a Stitch project, retrieve its metadata and assets using Stitch MCP:

1. **Project lookup**: Call `project_list` to find the target `project_id`.
2. **Canvas lookup**: Call `canvas_list` (`project_id`) to find `DESIGN.md`
   (`sourceType: "DESIGN_SYSTEM"`) and representative `SCREEN` nodes with their
   `sourceUri` file paths.
3. **Batch file read**: Call `file_get` with `project_id` and
   `paths: [node.sourceUri, ...]` to read raw HTML and/or `DESIGN.md` in one
   call.

## 🧠 Synthesis from Description

If you need to extract a design system from existing screens, use the `design-md` skill (in the `stitch-utilities` plugin).

If there are no existing screens (new project), or the user provides a direct description (e.g., "dark theme, blue and purple, rounded, Inter font"):

1. Map the user's vague terms to precise values using the design mappings (see `design-md` skill in `stitch-utilities` or `generate-design` skill).
2. Select concrete hex codes, font families, and roundness values.
3. Generate the `DESIGN.md` file (refer to the `design-md` skill in `stitch-utilities` for structure).
4. Proceed to the "Create or Update Design System in Stitch" step below.

## 📝 Output Structure

The `DESIGN.md` file should follow the structure defined in the `design-md` skill (in the `stitch-utilities` plugin).

## 🚀 Create or Update Design System in Stitch

After generating `.stitch/DESIGN.md`, make sure to also create or update the
design system in Stitch.

> [!WARNING]
> **Checkpoint — User Confirmation Required.**
> Before uploading, you **MUST** pause and ask the user for
> confirmation. Present a summary of the design system you are about to create
> (display name, key colors, fonts, and roundness) and wait for explicit approval
> before proceeding. Do **NOT** upload until the user confirms.

1. **Save `DESIGN.md`**: Call `file_save` with `project_id` and
   `files: [{path: "DESIGN.md", content: "<DESIGN.md text>", mime_type: "text/markdown"}]`.
2. **Place on Canvas (first time only)**: If `canvas_list` does not already
   have a node for `DESIGN.md`, call `canvas_add` with `project_id`,
   `source_uri: "DESIGN.md"`, `source_type: "DESIGN_SYSTEM"`, and
   `title: "Design System"`. Updating `DESIGN.md` later via `file_save` updates
   its canvas node automatically.

Once saved, Stitch holds the design tokens at the project level — you do NOT
need to repeat them in generation prompts.

## 🎨 Apply Design System to Screens

Call `conversation_send_message` with `canvas_node_ids` set to the target screen
node ID(s) (from `canvas_list`) and `context_paths: ["DESIGN.md"]` (or the
`DESIGN_SYSTEM` node ID in `canvas_node_ids`):

```json
{
  "project_id": "...",
  "canvas_node_ids": ["<screen-node-id>"],
  "context_paths": ["DESIGN.md"],
  "text": "Apply the attached DESIGN.md design system consistently to the selected screen(s)."
}
```

## 📋 Update Project Metadata

After writing `.stitch/DESIGN.md`, also create or update `.stitch/metadata.json`
to track the `projectId`, `title`, all known screens, and design system summary.
See [examples/metadata.json](examples/metadata.json) for the format.

## Schema Reference

See [reference/tool-schema.md](reference/tool-schema.md) for tool call examples.

## 💡 Best Practices

Refer to the `design-md` skill (in the `stitch-utilities` plugin) for best practices on describing design elements.
