# Design System Tool Schemas (Stitch MCP V2)

Use these examples to format your Stitch MCP design system tool calls correctly.

---

## `file_save`

Saves or updates `DESIGN.md` in the Stitch project filesystem as plain UTF-8 text.

```json
{
  "project_id": "4044680601076201931",
  "files": [
    {
      "path": "DESIGN.md",
      "content": "# Design System: My App\n...",
      "mime_type": "text/markdown"
    }
  ]
}
```

---

## `canvas_add`

Places `DESIGN.md` on the 2D canvas as a `DESIGN_SYSTEM` node. Call this only the first time; subsequent `file_save` calls to `"DESIGN.md"` update the canvas node automatically.

```json
{
  "project_id": "4044680601076201931",
  "source_uri": "DESIGN.md",
  "source_type": "DESIGN_SYSTEM",
  "title": "Design System"
}
```

---

## `canvas_list` + `file_get`

Lists canvas nodes to find `DESIGN.md` and `SCREEN` node IDs / `sourceUri` paths, then reads files in a single batch.

```json
{
  "project_id": "4044680601076201931"
}
```

```json
{
  "project_id": "4044680601076201931",
  "paths": ["DESIGN.md", "screens/home/index.html"]
}
```

---

## `conversation_send_message`

Applies `DESIGN.md` to one or more screens via the hosted Stitch design agent. Pass the target screen canvas node ID(s) in `canvas_node_ids` and attach `DESIGN.md` via `context_paths`.

```json
{
  "project_id": "4044680601076201931",
  "canvas_node_ids": ["98b50e2ddc9943efb387052637738f61"],
  "context_paths": ["DESIGN.md"],
  "text": "Apply the attached DESIGN.md design system consistently to the selected screen(s)."
}
```
