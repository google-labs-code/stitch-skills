# Stitch API reference

This document describes the data structures returned by the Stitch MCP server to ensure accurate component mapping.

### Metadata schema

When calling `canvas_list` with `{"project_id": "{projectId}"}`, the server returns `canvasNodes[]`, where each node has:
* **name**: Resource name (`projects/{projectId}/canvasNodes/{nodeId}`).
* **sourceUri**: Project-relative file path (e.g., `screens/home/index.html`, `DESIGN.md`). Pass one or more paths to `file_get` (`{"project_id": "{projectId}", "paths": [...]}`) to retrieve plain UTF-8 `content` (or base64 `data` for images) in a single batch.
* **sourceType**: `SCREEN`, `HTML`, `DESIGN_SYSTEM`, `DOCUMENT`, `IMAGE`, etc.
* **deviceType**, **width**, **height**, **x**, **y**: Target form factor (`DESKTOP`, `MOBILE`, `TABLET`) and canvas geometry.

### Technical mapping rules
1. **Element tracking**: Preserve `data-stitch-id` attributes as comments in the TSX to allow for future design synchronization.
2. **Asset handling**: Treat background images in the HTML as dynamic data. Extract the URLs into `mockData.ts` rather than hardcoding them into the component styles.
3. **Style extraction**: The HTML `<head>` contains a localized `tailwind.config`. This config must be merged with the local project theme to ensure colors like `primary` and `background-dark` render correctly.
