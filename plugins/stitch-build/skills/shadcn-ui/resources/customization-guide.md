# shadcn/ui Customization Guide

Learn how to customize shadcn/ui components to match your brand and design requirements.

## Theming Approach

shadcn/ui uses a CSS variable-based theming system, making it easy to customize colors, spacing, and other design tokens globally.

## Color Customization

### Understanding the Color System (Tailwind v4 Default)

Current `npx shadcn@latest create` scaffolds use **Tailwind CSS v4** with CSS-first theming in `src/index.css` (Vite) or `app/globals.css` (Next.js). Each semantic color has a base variable and a `-foreground` variable for text/content on top of it.

In Tailwind v4, `:root` and `.dark` store **full CSS color values** (`oklch(...)`, `hsl(...)`, or hex), and `@theme inline` exposes them as Tailwind color utilities (`bg-primary`, `text-foreground`, `border-border`, etc.):

**Base Color Variables** (`src/index.css` for Vite, `app/globals.css` for Next.js):
```css
@import "tailwindcss";

:root {
  --background: oklch(1 0 0);                 /* Page background */
  --foreground: oklch(0.145 0 0);             /* Primary text color */
  --primary: oklch(0.546 0.245 262.881);      /* Primary brand color */
  --primary-foreground: oklch(0.985 0 0);     /* Text on primary */
  --secondary: oklch(0.968 0.007 247.896);    /* Secondary actions */
  --secondary-foreground: oklch(0.205 0 0);   /* Text on secondary */
  --accent: oklch(0.968 0.007 247.896);       /* Accent highlights */
  --accent-foreground: oklch(0.205 0 0);      /* Text on accent */
  --muted: oklch(0.968 0.007 247.896);        /* Muted backgrounds */
  --muted-foreground: oklch(0.556 0 0);       /* Muted text */
  --destructive: oklch(0.577 0.245 27.325);   /* Error/danger */
  --destructive-foreground: oklch(0.985 0 0); /* Text on destructive */
  --border: oklch(0.922 0 0);                 /* Border colors */
  --input: oklch(0.922 0 0);                  /* Input borders */
  --ring: oklch(0.546 0.245 262.881);         /* Focus rings */
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
}
```

> **Warning (Tailwind v4):** Do **not** paste bare HSL triplets (like `--primary: 221.2 83.2% 53.3%;`) into a Tailwind v4 stylesheet. Because `@theme inline` maps `--color-primary: var(--primary)` directly without wrapping in `hsl(...)`, bare triplets are invalid CSS colors and cause every themed utility (`bg-primary`, `bg-background`, `text-foreground`, etc.) to silently compute to `transparent` (`rgba(0, 0, 0, 0)`) while `tsc` and `vite build` / `next build` pass with exit code 0 and no warnings.

### Changing Brand Colors

To match your brand on Tailwind v4, use any valid CSS color syntax (`oklch(...)`, `hsl(...)`, or hex):

```css
/* src/index.css (Vite) or app/globals.css (Next.js) */
:root {
  /* Using OKLCH (default in shadcn/ui v4 scaffolds) */
  --primary: oklch(0.585 0.233 277.117);
  --primary-foreground: oklch(1 0 0);

  /* Or using full hsl(...) / hex values */
  /* --primary: hsl(270 91% 65%); */
  /* --primary: #9333ea; */
}
```

**Supported CSS Color Formats (Tailwind v4)**:
- **OKLCH**: `oklch(lightness chroma hue)` (perceptually uniform, default in `shadcn@latest create`)
- **HSL**: `hsl(hue saturation lightness)` (must include the `hsl(...)` wrapper)
- **Hex / RGB**: `#2563eb`, `rgb(37 99 235)`

### Tools for Color Selection

1. **Shadcn Theme Generator**: https://ui.shadcn.com/themes (supports Tailwind v4 OKLCH and HSL)
2. **OKLCH Color Picker**: https://oklch.com/
3. **HSL Color Picker**: https://hslpicker.com/
4. **Coolors**: https://coolors.co/ (generates palettes)

### Creating a Color Scheme

Start with your primary brand color, then derive other colors using full CSS color values:

```css
/* src/index.css (Vite) or app/globals.css (Next.js) */
:root {
  /* 1. Primary brand color */
  --primary: hsl(230 90% 60%);
  --primary-foreground: hsl(0 0% 100%);

  /* 2. Lighter variant for secondary */
  --secondary: hsl(230 30% 95%);
  --secondary-foreground: hsl(230 90% 30%);

  /* 3. Subtle accent (shift hue slightly) */
  --accent: hsl(200 90% 60%);
  --accent-foreground: hsl(0 0% 100%);

  /* 4. Muted backgrounds (low saturation) */
  --muted: hsl(230 20% 96%);
  --muted-foreground: hsl(230 20% 40%);

  /* 5. Keep destructive red-based */
  --destructive: hsl(0 84% 60%);
  --destructive-foreground: hsl(0 0% 100%);
}
```

### Tailwind v3 Only: Bare HSL Triplets

Legacy **Tailwind v3 only** projects store bare HSL triplets (`hue saturation lightness` without `hsl(...)`) because `tailwind.config.js` / `tailwind.config.ts` wraps each variable with `hsl(var(--primary))`:

```css
/* Tailwind v3 only (requires hsl(var(--...)) in tailwind.config.js) */
@layer base {
  :root {
    --background: 0 0% 100%;
    --foreground: 222.2 84% 4.9%;
    --primary: 221.2 83.2% 53.3%;
    --primary-foreground: 210 40% 98%;
  }
}
```

## Dark Mode

### Setting Up Dark Mode

shadcn/ui includes dark mode support out of the box. On **Tailwind v4 (default)**, define `.dark` with full CSS color values alongside `@custom-variant dark`:

```css
/* src/index.css (Vite) or app/globals.css (Next.js) */
@custom-variant dark (&:is(.dark *));

.dark {
  --background: oklch(0.145 0 0);
  --foreground: oklch(0.985 0 0);
  --primary: oklch(0.623 0.214 259.815);
  --primary-foreground: oklch(0.985 0 0);
  /* ... all color variables as full CSS color values */
}
```

For **Tailwind v3 only** projects (paired with `darkMode: ["class"]` and `hsl(var(--...))` in `tailwind.config.js`), `.dark` uses bare HSL triplets inside `@layer base`:

```css
/* Tailwind v3 only */
@layer base {
  .dark {
    --background: 222.2 84% 4.9%;
    --foreground: 210 40% 98%;
    --primary: 221.2 83.2% 53.3%;
    --primary-foreground: 210 40% 98%;
  }
}
```

### Toggle Dark Mode

**Next.js with next-themes**:
```bash
npm install next-themes
```

```tsx
// app/providers.tsx
"use client"

import { ThemeProvider } from "next-themes"

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      {children}
    </ThemeProvider>
  )
}

// app/layout.tsx
import { Providers } from "./providers"

export default function RootLayout({ children }) {
  return (
    <html suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}

// components/theme-toggle.tsx
"use client"

import { Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"
import { Button } from "@/components/ui/button"

export function ThemeToggle() {
  const { setTheme, theme } = useTheme()

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => setTheme(theme === "light" ? "dark" : "light")}
    >
      <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
      <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
      <span className="sr-only">Toggle theme</span>
    </Button>
  )
}
```

## Component Customization

### Using Variants

shadcn/ui components use `class-variance-authority` (cva) for variants. Example from Button:

```typescript
// components/ui/button.tsx
import { cva, type VariantProps } from "class-variance-authority"

const buttonVariants = cva(
  "inline-flex items-center justify-center rounded-md text-sm font-medium",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: "border border-input bg-background hover:bg-accent",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-md px-3",
        lg: "h-11 rounded-md px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)
```

### Adding Custom Variants

To add a new variant, edit the component file in `components/ui/`:

```typescript
// Add new "success" variant to button
const buttonVariants = cva(
  "...",
  {
    variants: {
      variant: {
        default: "...",
        destructive: "...",
        // Add new variant
        success: "bg-green-600 text-white hover:bg-green-700",
      },
      // Add new size
      size: {
        default: "...",
        xl: "h-12 rounded-md px-10 text-base",
      },
    },
  }
)

// Update TypeScript interface
export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}
```

Usage:
```tsx
<Button variant="success" size="xl">Save Changes</Button>
```

### Creating Composite Components

Don't modify `components/ui/` directly. Instead, create wrapper components:

```tsx
// components/loading-button.tsx
import { Button, ButtonProps } from "@/components/ui/button"
import { Loader2 } from "lucide-react"

interface LoadingButtonProps extends ButtonProps {
  loading?: boolean
}

export function LoadingButton({ 
  loading, 
  children, 
  disabled,
  ...props 
}: LoadingButtonProps) {
  return (
    <Button disabled={loading || disabled} {...props}>
      {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
      {children}
    </Button>
  )
}
```

## Typography Customization

### Font Family

**Tailwind v4 (Default)**: Define font tokens inside `@theme inline` in `src/index.css` (Vite) or `app/globals.css` (Next.js):

```css
/* src/index.css (Vite) or app/globals.css (Next.js) */
@theme inline {
  --font-sans: var(--font-inter, "Inter"), system-ui, sans-serif;
  --font-heading: var(--font-poppins, "Poppins"), system-ui, sans-serif;
  --font-mono: "Fira Code", monospace;
}
```

**Tailwind v3 Only**: Extend `fontFamily` in `tailwind.config.js`:

```javascript
// Tailwind v3 only (tailwind.config.js)
module.exports = {
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        heading: ['Poppins', 'system-ui', 'sans-serif'],
        mono: ['Fira Code', 'monospace'],
      },
    },
  },
}
```

Import fonts in your layout (Next.js example):

```tsx
// app/layout.tsx
import { Inter, Poppins } from 'next/font/google'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })
const poppins = Poppins({ 
  weight: ['600', '700'], 
  subsets: ['latin'],
  variable: '--font-poppins',
})

export default function RootLayout({ children }) {
  return (
    <html className={`${inter.variable} ${poppins.variable}`}>
      <body className="font-sans">{children}</body>
    </html>
  )
}
```

Use in components:
```tsx
<h1 className="font-heading text-3xl">Heading</h1>
<p className="font-sans">Body text</p>
```

### Font Sizes

**Tailwind v4 (Default)**: Customize `--text-*` tokens in `@theme` inside `src/index.css` (Vite) or `app/globals.css` (Next.js):

```css
@theme {
  --text-xs: 0.75rem;    /* 12px */
  --text-sm: 0.875rem;   /* 14px */
  --text-base: 1rem;     /* 16px */
  --text-lg: 1.125rem;   /* 18px */
  --text-xl: 1.25rem;    /* 20px */
  --text-2xl: 1.5rem;    /* 24px */
  --text-3xl: 1.875rem;  /* 30px */
  --text-4xl: 2.25rem;   /* 36px */
  --text-5xl: 3rem;      /* 48px */
}
```

**Tailwind v3 Only**: Extend `fontSize` in `tailwind.config.js`:

```javascript
// Tailwind v3 only (tailwind.config.js)
module.exports = {
  theme: {
    extend: {
      fontSize: {
        'xs': '0.75rem',     // 12px
        'sm': '0.875rem',    // 14px
        'base': '1rem',      // 16px
        'lg': '1.125rem',    // 18px
        'xl': '1.25rem',     // 20px
        '2xl': '1.5rem',     // 24px
        '3xl': '1.875rem',   // 30px
        '4xl': '2.25rem',    // 36px
        '5xl': '3rem',       // 48px
        '6xl': '3.75rem',    // 60px
        '7xl': '4.5rem',     // 72px
      },
    },
  },
}
```

## Spacing & Layout

### Border Radius

Customize roundedness globally in `src/index.css` (Vite) or `app/globals.css` (Next.js):

```css
/* src/index.css (Vite) or app/globals.css (Next.js) */
:root {
  --radius: 0.625rem;  /* Default (10px) */

  /* Examples:
     --radius: 1rem;    (more rounded, 16px)
     --radius: 0;       (sharp edges)
     --radius: 1.5rem;  (very rounded, 24px)
  */
}

/* Tailwind v4 exposes derived radius utilities via @theme inline */
@theme inline {
  --radius-sm: calc(var(--radius) - 4px);
  --radius-md: calc(var(--radius) - 2px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);
}
```

This affects all components using `rounded-xl`, `rounded-lg`, `rounded-md`, `rounded-sm`.

### Custom Spacing

**Tailwind v4 (Default)**: Tailwind v4 derives spacing dynamically from `--spacing` (so `w-72`, `p-84`, `gap-96` work automatically), and you can define named spacing tokens in `@theme`:

```css
/* src/index.css (Vite) or app/globals.css (Next.js) */
@theme {
  --spacing-sidebar: 18rem;
  --spacing-section: 5rem;
}
```

**Tailwind v3 Only**: Extend `spacing` in `tailwind.config.js`:

```javascript
// Tailwind v3 only (tailwind.config.js)
module.exports = {
  theme: {
    extend: {
      spacing: {
        '72': '18rem',
        '84': '21rem',
        '96': '24rem',
      },
    },
  },
}
```

## Animation Customization

### Adjusting Existing Animations

**Tailwind v4 (Default)**: Define `@keyframes` and `--animate-*` tokens in `@theme` inside `src/index.css` (Vite) or `app/globals.css` (Next.js):

```css
@theme {
  --animate-accordion-down: accordion-down 0.15s ease-out;
  --animate-accordion-up: accordion-up 0.15s ease-out;
}

@keyframes accordion-down {
  from { height: 0; }
  to { height: var(--radix-accordion-content-height); }
}

@keyframes accordion-up {
  from { height: var(--radix-accordion-content-height); }
  to { height: 0; }
}
```

**Tailwind v3 Only** (`tailwind.config.js`):

```javascript
// Tailwind v3 only (tailwind.config.js)
module.exports = {
  theme: {
    extend: {
      keyframes: {
        // Make accordion faster
        "accordion-down": {
          from: { height: 0 },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: 0 },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.15s ease-out", // Faster
        "accordion-up": "accordion-up 0.15s ease-out",
      },
    },
  },
}
```

### Adding New Animations

**Tailwind v4 (Default)**:

```css
/* src/index.css (Vite) or app/globals.css (Next.js) */
@theme {
  --animate-fade-in: fade-in 0.3s ease-out;
  --animate-slide-in-bottom: slide-in-bottom 0.3s ease-out;
}

@keyframes fade-in {
  0% { opacity: 0; }
  100% { opacity: 1; }
}

@keyframes slide-in-bottom {
  0% { transform: translateY(100%); }
  100% { transform: translateY(0); }
}
```

**Tailwind v3 Only** (`tailwind.config.js`):

```javascript
// Tailwind v3 only (tailwind.config.js)
module.exports = {
  theme: {
    extend: {
      keyframes: {
        "fade-in": {
          "0%": { opacity: 0 },
          "100%": { opacity: 1 },
        },
        "slide-in-bottom": {
          "0%": { transform: "translateY(100%)" },
          "100%": { transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.3s ease-out",
        "slide-in-bottom": "slide-in-bottom 0.3s ease-out",
      },
    },
  },
}
```

Use in components:
```tsx
<div className="animate-fade-in">Content</div>
```

## Advanced Customization

### Creating a Design System

Structure your customizations:

```
src/
├── index.css                # Global CSS, @theme inline & CSS variables (or app/globals.css in Next.js)
├── styles/
│   ├── themes/
│   │   ├── default.css      # Default theme
│   │   └── brand.css        # Brand-specific overrides
│   └── components/
│       └── custom.css       # Component-specific styles
├── lib/
│   └── design-tokens.ts     # Shared constants
└── components/
    ├── ui/                  # shadcn components (don't modify)
    └── custom/              # Your wrapper components
```

### Design Tokens File

```typescript
// lib/design-tokens.ts
export const designTokens = {
  colors: {
    brand: {
      primary: 'hsl(230, 90%, 60%)',
      secondary: 'hsl(230, 30%, 95%)',
    },
  },
  spacing: {
    section: '5rem',
    card: '1.5rem',
  },
  radius: {
    card: '1rem',
    button: '0.5rem',
  },
  typography: {
    h1: 'text-5xl font-heading font-bold',
    h2: 'text-4xl font-heading font-semibold',
    h3: 'text-3xl font-heading font-semibold',
    body: 'text-base font-sans',
    small: 'text-sm text-muted-foreground',
  },
} as const
```

Use in components:
```tsx
import { designTokens } from "@/lib/design-tokens"

<h1 className={designTokens.typography.h1}>Title</h1>
```

## Best Practices

1. **Don't modify `components/ui/` files directly**: Create wrapper components instead
2. **Use CSS variables for theming**: Easier to maintain and switch themes
3. **Extend, don't replace defaults**: Add custom tokens via `@theme` in Tailwind v4 (or `theme.extend` in Tailwind v3)
4. **Keep variants in component files**: Co-locate variant logic with components
5. **Test dark mode**: Ensure all customizations work in both themes
6. **Document custom variants**: Add comments for custom additions
7. **Use consistent spacing**: Stick to Tailwind's spacing scale
8. **Maintain accessibility**: Don't sacrifice contrast for aesthetics

## Resources

- [Tailwind CSS Customization](https://tailwindcss.com/docs/theme)
- [CVA Documentation](https://cva.style/docs)
- [Radix UI Theming](https://www.radix-ui.com/themes/docs/theme/overview)
- [HSL Color Theory](https://www.w3.org/TR/css-color-3/#hsl-color)
