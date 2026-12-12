# Design System Tool Schemas

Use these examples to format your Stitch MCP design system tool calls correctly.

---

## V2 (`/mcp/v2`) Tool Schemas

### `file_save`

Saves or updates `DESIGN.md` in the Stitch project filesystem as plain UTF-8 text.

```json
{
  "projectId": "4044680601076201931",
  "files": [
    {
      "path": "DESIGN.md",
      "content": "# Design System: My App\n...",
      "mimeType": "text/markdown"
    }
  ]
}
```

### `canvas_add`

Places `DESIGN.md` on the 2D canvas as a `DESIGN_SYSTEM` node. Call this only the first time; subsequent `file_save` calls to `"DESIGN.md"` update the canvas node automatically.

```json
{
  "projectId": "4044680601076201931",
  "sourceUri": "DESIGN.md",
  "sourceType": "DESIGN_SYSTEM",
  "title": "Design System"
}
```

### `file_get`

Reads `DESIGN.md` and/or screen HTML files in a single batch.

```json
{
  "projectId": "4044680601076201931",
  "paths": ["DESIGN.md", "screens/home/index.html"]
}
```

### `conversation_send_message`

Applies `DESIGN.md` to one or more screens via the hosted Stitch design agent. Pass the target screen canvas node ID(s) in `canvasNodeIds` and attach `DESIGN.md` via `contextPaths`.

```json
{
  "projectId": "4044680601076201931",
  "canvasNodeIds": ["98b50e2ddc9943efb387052637738f61"],
  "contextPaths": ["DESIGN.md"],
  "text": "Apply the attached DESIGN.md design system consistently to the selected screen(s)."
}
```

---

## V1 (`/mcp/v1`) Tool Schemas

### Upload `DESIGN.md` (via `upload_to_stitch.py` script)

Uploads a `DESIGN.md` file to a project via the `BatchCreateScreens` endpoint.
This is the first step in creating a design system from a markdown file.

> [!WARNING]
> Do **not** call the `upload_design_md` MCP tool directly. Its `outputSchema`
> references `#/$defs/ScreenInstance` without defining `$defs`, so strict MCP
> clients reject the tool before it runs (see
> [issue #90](https://github.com/google-labs-code/stitch-skills/issues/90)).
> Use the `upload-to-stitch` script instead; it also handles base64 encoding
> in-process, avoiding the model's output token limit.

```bash
python3 <UPLOAD_TO_STITCH_SKILL_DIR>/scripts/upload_to_stitch.py \
  --project-id <PROJECT_ID> \
  --file-path /path/to/DESIGN.md \
  --api-key <API_KEY>
```

Replace `<UPLOAD_TO_STITCH_SKILL_DIR>` with the absolute path to the installed
`upload-to-stitch` skill directory (sibling to `manage-design-system`, or
`plugins/stitch-design/skills/upload-to-stitch` in a repo clone).

---

## `create_design_system_from_design_md`

Creates a design system for a project using the uploaded `DESIGN.md` file.

```json
{
  "projectId": "4044680601076201931",
  "selectedScreenInstance": {
    "id": "98b50e2ddc9943efb387052637738f61",
    "sourceScreen": "projects/4044680601076201931/screens/98b50e2ddc9943efb387052637738f61"
  },
  "deviceType": "DESKTOP"
}
```

> [!NOTE]
> You must upload `DESIGN.md` via the script first to get the source screen ID, and then fetch the project details with `get_project` to find the corresponding screen instance ID to pass as `id` in `selectedScreenInstance`.

---

## `update_design_system`

Updates an existing design system for a project. This is **required** immediately after calling `create_design_system` to set the theme and display the design system in the UI.

> [!NOTE]
> While `update_design_system` is mandatory after the basic `create_design_system` call, you do **not** need to call it after `create_design_system_from_design_md`. The latter automatically populates and updates all theme tokens directly from the parsed YAML frontmatter of the uploaded `DESIGN.md`.

```json
{
  "name": "assets/15996705518239280238",
  "projectId": "4044680601076201931",
  "designSystem": {
    "displayName": "My Design System",              // REQUIRED. Display name of the design system
    "theme": {                                      // REQUIRED. The design theme object
      "colorMode": "LIGHT",                         // REQUIRED. Options: LIGHT, DARK
      "headlineFont": "INTER",                      // REQUIRED. Must be a valid DesignTheme.Font enum value (see Font Options below)
      "bodyFont": "INTER",                          // REQUIRED. Same valid font enum values as headlineFont
      "labelFont": "INTER",                         // OPTIONAL. Same valid font enum values as headlineFont
      "roundness": "ROUND_EIGHT",                   // REQUIRED. Options: ROUND_FOUR, ROUND_EIGHT, ROUND_TWELVE, ROUND_FULL
      "customColor": "#0EA5E9",                   // REQUIRED. Primary brand color / seed color for dynamic color system (hex)
      "colorVariant": "FIDELITY",                   // OPTIONAL. Options: FIDELITY, NEUTRAL, TONAL_SPOT, VIBRANT, EXPRESSIVE, CONTENT, MONOCHROME, FRUIT_SALAD, RAINBOW
      "overridePrimaryColor": "#996e47",          // OPTIONAL. Override primary color (hex)
      "overrideSecondaryColor": "#0EA5E9",        // OPTIONAL. Override secondary color (hex)
      "overrideTertiaryColor": "#c4956a",         // OPTIONAL. Override tertiary color (hex)
      "overrideNeutralColor": "#0D0D0D",          // OPTIONAL. Override neutral color (hex)
      "designMd": "# Design System..."              // OPTIONAL. Markdown string with detailed design system spec
    }
  }
}
```

### Field Reference

#### Required Fields

| Field | Type | Description |
|:------|:-----|:------------|
| `displayName` | string | Human-readable name for the design system (top-level on `designSystem`) |
| `colorMode` | enum | `LIGHT` or `DARK` |
| `headlineFont` | enum | Font for headlines and display text. See Font Options below. |
| `bodyFont` | enum | Font for body text. See Font Options below. |
| `roundness` | enum | `ROUND_FOUR`, `ROUND_EIGHT`, `ROUND_TWELVE`, `ROUND_FULL` |
| `customColor` | hex | Primary brand / seed color for the dynamic color system (e.g., `#E8732A`) |

#### Optional Fields

| Field | Type | Description |
|:------|:-----|:------------|
| `labelFont` | enum | Font for labels and captions. Defaults to `bodyFont` if omitted. |
| `colorVariant` | enum | `MONOCHROME`, `NEUTRAL`, `TONAL_SPOT`, `VIBRANT`, `EXPRESSIVE`, `FIDELITY`, `CONTENT`, `RAINBOW`, `FRUIT_SALAD` |
| `overridePrimaryColor` | hex | Override primary color (e.g., `#E8732A`) |
| `overrideSecondaryColor` | hex | Override secondary color (e.g., `#1B6B93`) |
| `overrideTertiaryColor` | hex | Override tertiary color (e.g., `#F2A541`) |
| `overrideNeutralColor` | hex | Override neutral color (e.g., `#FAF7F2`) |
| `designMd` | string | Markdown string with detailed design system specifications |

#### Font Options

Pass only enum values from the live `DesignTheme.Font` schema below. Passing any font name not in this enum (for example `ROBOTO` or `LATO` — use `ROBOTO_FLEX` instead of `ROBOTO`) fails with `"Request contains an invalid argument."`.

| Value | Font Name |
|:------|:----------|
| `ANTON` | Anton |
| `ANYBODY` | Anybody |
| `ARCHIVO_NARROW` | Archivo Narrow |
| `ARIMO` | Arimo |
| `ATKINSON_HYPERLEGIBLE_NEXT` | Atkinson Hyperlegible Next |
| `BARLOW_CONDENSED` | Barlow Condensed |
| `BEBAS_NEUE` | Bebas Neue |
| `BE_VIETNAM_PRO` | Be Vietnam Pro |
| `BODONI_MODA` | Bodoni Moda |
| `BRICOLAGE_GROTESQUE` | Bricolage Grotesque |
| `CHIVO` | Chivo |
| `CLIMATE_CRISIS` | Climate Crisis |
| `COMFORTAA` | Comfortaa |
| `COURIER_PRIME` | Courier Prime |
| `DM_SANS` | DM Sans |
| `DOMINE` | Domine |
| `EB_GARAMOND` | EB Garamond |
| `EPILOGUE` | Epilogue |
| `FIRA_SANS` | Fira Sans |
| `GEIST` | Geist |
| `GOOGLE_SANS` | Google Sans |
| `GOOGLE_SANS_CODE` | Google Sans Code |
| `GOOGLE_SANS_FLEX` | Google Sans Flex |
| `GOOGLE_SANS_MONO` | Google Sans Mono |
| `GOOGLE_SANS_TEXT` | Google Sans Text |
| `HANKEN_GROTESK` | Hanken Grotesk |
| `IBM_PLEX_SANS` | IBM Plex Sans |
| `IBM_PLEX_SERIF` | IBM Plex Serif |
| `INTER` | Inter |
| `JETBRAINS_MONO` | JetBrains Mono |
| `KARLA` | Karla |
| `LEXEND` | Lexend |
| `LIBRE_CASLON_TEXT` | Libre Caslon Text |
| `LIBRE_FRANKLIN` | Libre Franklin |
| `LITERATA` | Literata |
| `MANROPE` | Manrope |
| `MERRIWEATHER` | Merriweather |
| `METROPHOBIC` | Metrophobic |
| `MONTSERRAT` | Montserrat |
| `NEWSREADER` | Newsreader |
| `NOTO_SANS` | Noto Sans |
| `NOTO_SERIF` | Noto Serif |
| `NUNITO_SANS` | Nunito Sans |
| `OPEN_SANS` | Open Sans |
| `OSWALD` | Oswald |
| `OUTFIT` | Outfit |
| `PLAYFAIR_DISPLAY` | Playfair Display |
| `PLUS_JAKARTA_SANS` | Plus Jakarta Sans |
| `POIRET_ONE` | Poiret One |
| `PUBLIC_SANS` | Public Sans |
| `QUESTRIAL` | Questrial |
| `QUICKSAND` | Quicksand |
| `RALEWAY` | Raleway |
| `ROBOTO_FLEX` | Roboto Flex |
| `RUBIK` | Rubik |
| `SORA` | Sora |
| `SOURCE_SANS_3` | Source Sans 3 |
| `SOURCE_SERIF_4` | Source Serif 4 |
| `SPACE_GROTESK` | Space Grotesk |
| `SPACE_MONO` | Space Mono |
| `SPLINE_SANS` | Spline Sans |
| `SYNE` | Syne |
| `VOLLKORN` | Vollkorn |
| `WORK_SANS` | Work Sans |

> [!WARNING]
> Omit the legacy `font` field when updating the design system to avoid "invalid argument" errors.


> [!NOTE]
> The `namedColors` object above is abbreviated. The full response contains 50+
> Material 3 color tokens including all container, fixed, and inverse variants.

---

## `apply_design_system`

Applies a design system to one or more screens in a project.

> [!IMPORTANT]
> `selectedScreenInstances` must contain **only** `id` and `sourceScreen` — do NOT
> include position/dimension fields (`x`, `y`, `width`, `height`) or the request
> will fail with "invalid argument". Get the screen instance IDs from
> `get_project`.

```json
{
  "projectId": "4044680601076201931",
  "assetId": "c277fcdfc1e04baf91b92d975ff4c54a",
  "selectedScreenInstances": [
    {
      "id": "98b50e2ddc9943efb387052637738f61",
      "sourceScreen": "projects/4044680601076201931/screens/98b50e2ddc9943efb387052637738f61"
    },
    {
      "id": "ab12cd34ef56789012345678abcdef01",
      "sourceScreen": "projects/4044680601076201931/screens/ab12cd34ef56789012345678abcdef01"
    }
  ]
}
```

**How to get the required IDs:**
1. Call `get_project` to retrieve `screenInstances` — each has an `id` and
   `sourceScreen`.
2. Call `list_design_systems` to retrieve the design system `name` (format:
   `assets/{assetId}`) — use the part after `assets/` as the `assetId`.
3. Filter out any instances with `type: "DESIGN_SYSTEM_INSTANCE"` — only pass
   real screens.