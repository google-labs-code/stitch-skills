# Stitch API reference

This document describes the data structures returned by the Stitch MCP server to ensure accurate component mapping.

### Metadata schema
When calling `get_screen` with `{"name": "projects/{projectId}/screens/{screenId}"}`, the server returns a JSON object with these key properties:
* **htmlCode**: Contains `name` (`projects/{projectId}/files/{fileId}`). Pass this to the `download_file` MCP tool to retrieve the raw HTML string (`html`). Do **not** fetch `downloadUrl` with unauthenticated `curl` or `web_fetch` (it requires credentials and returns a JSON wrapper).
* **screenshot**: When present, includes `name` (`projects/{projectId}/files/{fileId}`). Pass this to `download_file` to retrieve the full-resolution base64-encoded PNG (`image`) for verifying layout intent.
* **deviceType**: Usually set to `DESKTOP`. All generated components should prioritize the corresponding viewport (2560px width) as the base layout.

### Technical mapping rules
1. **Element tracking**: Preserve `data-stitch-id` attributes as comments in the TSX to allow for future design synchronization.
2. **Asset handling**: Treat background images in the HTML as dynamic data. Extract the URLs into `mockData.ts` rather than hardcoding them into the component styles.
3. **Style extraction**: The HTML `<head>` contains a localized `tailwind.config`. This config must be merged with the local project theme to ensure colors like `primary` and `background-dark` render correctly.
