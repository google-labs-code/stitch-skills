# Baton File Schema

The baton file (`next-prompt.md`) is the communication mechanism between loop iterations. It tells the next agent what to build.

## Format

```yaml
---
page: <filename-without-extension>
---
<prompt-content>
```

## Fields

### Frontmatter (YAML)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `page` | string | Yes | Output filename (without `.html` extension) |

### Body (Markdown)

The body contains the full Stitch prompt, which must include:

1. **One-line description** with vibe/atmosphere keywords
2. **Design System block** (required) — copied verbatim from `DESIGN.md` Section 6, including every color, typography, spacing, shape, shadow, layout, and section-order token
3. **Page Structure** — numbered list of sections/components

## Example

```markdown
---
page: achievements
---
A competitive, gamified achievements page with terminal aesthetics.

**DESIGN SYSTEM (REQUIRED):**
- Platform: Web, Desktop-first
- Theme: Dark, minimal, data-focused
- Background: Deep charcoal/near-black (#0f1419) — `bg-background`
- Primary Accent: Teal/Cyan (#2dd4bf) — `bg-primary` / `text-primary`
- Text Primary: White (#ffffff) — `text-foreground`
- Font: Clean sans-serif (Inter, SF Pro, or system default) — `font-sans`
- Type Scale: H1 `text-4xl`, H2 `text-3xl`, body `text-base`
- Shape: Buttons `rounded-lg`, cards `rounded-xl`
- Shadows: `shadow-sm` on hover
- Spacing: Cards `p-6`, sections `py-20`
- Layout: Centered content, max-width container — `max-w-7xl mx-auto`, `grid-cols-1 md:grid-cols-2 lg:grid-cols-3`

**Page Structure:**
1. Header with title "Achievements" and navigation
2. Badge grid showing locked/unlocked states with icons
3. Progress section with milestone bars
4. Footer with links to other pages
```

## Validation Rules

Before completing an iteration, validate your baton:

- [ ] `page` frontmatter field exists and is a valid filename
- [ ] Prompt includes the complete design system block copied verbatim from Section 6
- [ ] Design system block includes Tailwind-aligned colors, typography, spacing, shape, shadows, layout, and section order
- [ ] Prompt describes a page NOT already in `SITE.md` sitemap
- [ ] Prompt includes specific page structure details
