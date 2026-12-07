# shadcn/ui Setup Guide

This guide walks you through setting up shadcn/ui in both new and existing projects.

## Prerequisites

Before you begin, ensure you have:
- **Node.js 18+** installed
- **React 18+** in your project
- **Tailwind CSS 4.0+** configured (default for new projects; **Tailwind CSS 3.0+** supported for legacy projects)
- A package manager: npm, yarn, pnpm, or bun

## Quick Start (New Project)

### Option 1: npx shadcn create (Recommended)

The easiest way to start a new project with shadcn/ui is using the `create` command, which scaffolds a **Tailwind CSS v4** CSS-first project (`src/index.css` for Vite, `app/globals.css` for Next.js) with `@theme inline` and full CSS color values (`oklch(...)`).

**Interactive usage:**
```bash
npx shadcn@latest create
```

**Non-interactive usage (recommended for coding agents and scripts so prompts do not stall):**
```bash
# Vite + React (Radix UI, Nova preset)
npx -y shadcn@latest create -t vite -b radix -p nova -n my-app --no-monorepo -y

# Next.js (Radix UI, Nova preset)
npx -y shadcn@latest create -t next -b radix -p nova -n my-app --no-monorepo -y
```

Key flags:
- `-t`: Template (`vite`, `next`, etc.)
- `-b`: Component primitive library (`radix` or `base`)
- `-p`: Visual preset (`vega`, `nova`, `maia`, `lyra`, `mira`)
- `-n`: Project directory name
- `--no-monorepo`: Scaffold a single app package
- `-y`: Accept defaults without interactive prompts

When run interactively, the command guides you through:
1.  **Project Name**: Directory for your app.
2.  **Visual Style**: Choose from Vega, Nova, Maia, Lyra, Mira, or Classic.
3.  **Base Color**: Select your primary theme color.
4.  **Framework**: Next.js, Vite, Laravel, etc.
5.  **Component Library**: Choose **Radix UI** or **Base UI**.
6.  **RTL Support**: Enable Right-to-Left support if needed.

### Option 2: Classic Manual Setup (Next.js)

```bash
# Create a new Next.js project (includes Tailwind CSS v4)
npx create-next-app@latest my-app
cd my-app

# Initialize shadcn/ui
npx shadcn@latest init

# Add your first component
npx shadcn@latest add button
```

### Option 3: Classic Manual Setup (Vite + React)

**Tailwind v4 (Default):**
```bash
# Create a new Vite project
npm create vite@latest my-app -- --template react-ts
cd my-app
npm install

# Install Tailwind CSS v4 and the Vite plugin
npm install tailwindcss @tailwindcss/vite
```

Add `tailwindcss()` to `vite.config.ts` (see Step 4 below) and replace `src/index.css` with `@import "tailwindcss";`, then run:

```bash
# Initialize shadcn/ui
npx shadcn@latest init

# Add your first component
npx shadcn@latest add button
```

> **Tailwind v3 only:** `npx tailwindcss init -p` was removed in Tailwind v4. If you are intentionally pinning Tailwind v3, install `npm install -D tailwindcss@3 postcss autoprefixer` and run `npx tailwindcss init -p` before `npx shadcn@latest init`.

## Existing Project Setup

### Step 1: Ensure Tailwind CSS is Installed

#### Tailwind v4 (Default)

Tailwind v4 uses CSS-first configuration (no `tailwind.config.js` and no `npx tailwindcss init`):

- **Vite**: Install `npm install tailwindcss @tailwindcss/vite`, register `tailwindcss()` in `vite.config.ts`, and add `@import "tailwindcss";` to `src/index.css`.
- **Next.js / PostCSS**: Install `npm install tailwindcss @tailwindcss/postcss postcss`, add `"@tailwindcss/postcss": {}` to `postcss.config.mjs`, and add `@import "tailwindcss";` to `app/globals.css`.

#### Tailwind v3 Only

If your existing project uses Tailwind CSS v3:

```bash
# Tailwind v3 only
npm install -D tailwindcss@3 postcss autoprefixer
npx tailwindcss init -p
```

Configure `tailwind.config.js` (**Tailwind v3 only**):

```javascript
// Tailwind v3 only (tailwind.config.js)
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}
```

### Step 2: Initialize shadcn/ui

Run the initialization command:

```bash
npx shadcn@latest init
```

You'll be asked to configure:

1. **Style**: Choose between `default`, `new-york`, or one of the new styles (Vega, Nova, etc.)
   - `default`: Clean and minimal design
   - `new-york`: More refined with subtle details

2. **Base Color**: Choose your primary color palette
   - slate, gray, zinc, neutral, or stone

3. **CSS Variables**: Recommend `yes` for easier theming

4. **TypeScript**: Recommend `yes` for type safety

5. **Import Alias**: Default is `@/components` (recommended)

6. **React Server Components**: Choose based on your framework
   - `yes` for Next.js 13+ with app directory
   - `no` for Vite, CRA, or Next.js pages directory

7. **RTL Support**: Answer `yes` if you need Right-to-Left layout support (this will use logical properties like `ms-4` instead of `ml-4`).

## Advanced Features

### Visual Styles
shadcn/ui now offers multiple visual styles beyond the defaults:
- **Vega**: The classic shadcn/ui look.
- **Nova**: Reduced padding/margins, compact.
- **Maia**: Soft, rounded, generous spacing.
- **Lyra**: Boxy, sharp, mono font friendly.
- **Mira**: Dense, compact.

### Base UI Support
You can now choose between **Radix UI** and **Base UI** as the underlying primitive library. They share the same component API/abstraction, so your usage remains consistent.


### Step 3: Verify Configuration

The `create` or `init` command creates/updates several files.

#### Tailwind v4 (Default)

**components.json** (root of project; note `"config": ""` because Tailwind v4 is CSS-first):
```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "new-york",
  "rsc": false,
  "tsx": true,
  "tailwind": {
    "config": "",
    "css": "src/index.css",
    "baseColor": "neutral",
    "cssVariables": true
  },
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils"
  }
}
```
*(In Next.js App Router projects, `"rsc"` is `true` and `"css"` is typically `"app/globals.css"` or `"src/app/globals.css"`.)*

**src/lib/utils.ts**:
```typescript
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
```

**Global CSS** (`src/index.css` for Vite, `app/globals.css` for Next.js):
```css
@import "tailwindcss";
@import "tw-animate-css";

@custom-variant dark (&:is(.dark *));

:root {
  --radius: 0.625rem;
  --background: oklch(1 0 0);
  --foreground: oklch(0.145 0 0);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.145 0 0);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.145 0 0);
  --primary: oklch(0.205 0 0);
  --primary-foreground: oklch(0.985 0 0);
  --secondary: oklch(0.97 0 0);
  --secondary-foreground: oklch(0.205 0 0);
  --muted: oklch(0.97 0 0);
  --muted-foreground: oklch(0.556 0 0);
  --accent: oklch(0.97 0 0);
  --accent-foreground: oklch(0.205 0 0);
  --destructive: oklch(0.577 0.245 27.325);
  --destructive-foreground: oklch(0.985 0 0);
  --border: oklch(0.922 0 0);
  --input: oklch(0.922 0 0);
  --ring: oklch(0.708 0 0);
}

.dark {
  --background: oklch(0.145 0 0);
  --foreground: oklch(0.985 0 0);
  --card: oklch(0.205 0 0);
  --card-foreground: oklch(0.985 0 0);
  --popover: oklch(0.205 0 0);
  --popover-foreground: oklch(0.985 0 0);
  --primary: oklch(0.922 0 0);
  --primary-foreground: oklch(0.205 0 0);
  --secondary: oklch(0.269 0 0);
  --secondary-foreground: oklch(0.985 0 0);
  --muted: oklch(0.269 0 0);
  --muted-foreground: oklch(0.708 0 0);
  --accent: oklch(0.269 0 0);
  --accent-foreground: oklch(0.985 0 0);
  --destructive: oklch(0.704 0.191 22.216);
  --destructive-foreground: oklch(0.985 0 0);
  --border: oklch(1 0 0 / 10%);
  --input: oklch(1 0 0 / 15%);
  --ring: oklch(0.556 0 0);
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --radius-sm: calc(var(--radius) - 4px);
  --radius-md: calc(var(--radius) - 2px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);
}

@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply bg-background text-foreground;
  }
}
```

> **Warning (Tailwind v4):** Always use full CSS color values (`oklch(...)`, `hsl(...)`, or hex) inside `:root` and `.dark`. Pasting Tailwind v3 bare HSL triplets (`--primary: 221.2 83.2% 53.3%;`) into a Tailwind v4 stylesheet causes themed utilities (`bg-primary`, `bg-background`, `text-foreground`, etc.) to silently compute to `transparent` (`rgba(0, 0, 0, 0)`) while `tsc` and builds still succeed with exit code 0.

#### Tailwind v3 Only

Legacy Tailwind v3 projects use `tailwind.config.js` (with `hsl(var(--...))` wrappers and `tailwindcss-animate`) alongside bare HSL triplets in `globals.css`:

**components.json (Tailwind v3 only)**:
```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "default",
  "rsc": false,
  "tsx": true,
  "tailwind": {
    "config": "tailwind.config.js",
    "css": "src/index.css",
    "baseColor": "slate",
    "cssVariables": true
  },
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils"
  }
}
```

**tailwind.config.js (Tailwind v3 only)**:
```javascript
// Tailwind v3 only
/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        // ... more colors
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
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
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
}
```

**globals.css (Tailwind v3 only)**:
```css
/* Tailwind v3 only (paired with hsl(var(--...)) in tailwind.config.js) */
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --background: 0 0% 100%;
    --foreground: 222.2 84% 4.9%;
    --card: 0 0% 100%;
    --card-foreground: 222.2 84% 4.9%;
    --popover: 0 0% 100%;
    --popover-foreground: 222.2 84% 4.9%;
    --primary: 221.2 83.2% 53.3%;
    --primary-foreground: 210 40% 98%;
    --secondary: 210 40% 96.1%;
    --secondary-foreground: 222.2 47.4% 11.2%;
    --muted: 210 40% 96.1%;
    --muted-foreground: 215.4 16.3% 46.9%;
    --accent: 210 40% 96.1%;
    --accent-foreground: 222.2 47.4% 11.2%;
    --destructive: 0 84.2% 60.2%;
    --destructive-foreground: 210 40% 98%;
    --border: 214.3 31.8% 91.4%;
    --input: 214.3 31.8% 91.4%;
    --ring: 221.2 83.2% 53.3%;
    --radius: 0.5rem;
  }

  .dark {
    --background: 222.2 84% 4.9%;
    --foreground: 210 40% 98%;
    /* ... dark mode variables */
  }
}

@layer base {
  * {
    @apply border-border;
  }
  body {
    @apply bg-background text-foreground;
  }
}
```

### Step 4: Configure Path Aliases

Ensure your `tsconfig.json` includes path aliases:

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"]
    }
  }
}
```

For Vite, also update `vite.config.ts` (including `@tailwindcss/vite` on Tailwind v4):

```typescript
import path from "path"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})
```

### Step 5: Add Components

Now you can add components:

```bash
# Add individual components
npx shadcn@latest add button
npx shadcn@latest add card
npx shadcn@latest add dialog

# Add multiple components at once
npx shadcn@latest add button card dialog input label
```

Components will be added to `src/components/ui/` by default.

## Framework-Specific Considerations

### Next.js App Router

- Set `rsc: true` in `components.json`
- Add `"use client"` to stateful components
- Import components work from server components by default

### Next.js Pages Router

- Set `rsc: false` in `components.json`
- All components are client-side by default

### Vite

- Ensure path aliases and `@tailwindcss/vite` (Tailwind v4) are configured in `vite.config.ts`
- Import `src/index.css` (or your configured `tailwind.css` file) in your main entry point (`main.tsx`)

### Create React App

- Use `craco` or `react-app-rewired` for path alias support
- Or use relative imports instead of aliases

## Verification Steps

1. **Check file structure**:
   ```
   src/
   ├── components/
   │   └── ui/
   ├── lib/
   │   └── utils.ts
   └── index.css (or globals.css)
   ```

2. **Test a simple component**:
   ```tsx
   import { Button } from "@/components/ui/button"
   
   export default function App() {
     return <Button>Click me</Button>
   }
   ```

3. **Verify Tailwind is working**:
   - Component should render with proper styling
   - Check browser dev tools for applied classes

4. **Test dark mode** (if using CSS variables):
   ```tsx
   <html className="dark">
   ```

## Troubleshooting

### "Cannot find module '@/components/ui/button'"

**Solution**: Check path alias configuration in `tsconfig.json` and framework config.

### Styles not applying

**Solution**: 
- Ensure your global CSS file (`src/index.css` for Vite, `app/globals.css` for Next.js) is imported in your app entry point
- On Tailwind v4, check that `@import "tailwindcss";` and `@theme inline` are present (Tailwind v4 does not use `tailwind.config.js`)
- On **Tailwind v3 only**, verify `tailwind.config.*` `content` paths include your files

### Themed colors render transparent (Tailwind v4)

**Solution**:
- Check `:root` and `.dark` in `src/index.css` (Vite) or `app/globals.css` (Next.js) for Tailwind v3 bare HSL triplets like `--primary: 221.2 83.2% 53.3%;`
- Replace bare triplets with full CSS color values (`oklch(...)`, `hsl(...)`, or hex), because `@theme inline` maps `--color-primary: var(--primary)` directly and bare triplets silently compute to `transparent` (`rgba(0, 0, 0, 0)`) even when `tsc` and builds pass

### TypeScript errors in components

**Solution**:
- Run `npm install` to ensure all dependencies are installed
- Check that `@types/react` is installed
- Restart TypeScript server in your editor

### Components look broken

**Solution**:
- On Tailwind v4, verify `tw-animate-css` is installed and imported (`@import "tw-animate-css";`); on **Tailwind v3 only**, verify `tailwindcss-animate` is installed
- Check that CSS variables are properly defined with valid color values
- Ensure you're not overriding component styles globally

## Next Steps

1. Browse the [component catalog](./component-catalog.md)
2. Read the [customization guide](./customization-guide.md)
3. Check out example implementations in `/examples`
4. Join the [shadcn/ui Discord](https://discord.com/invite/vNvTqVaWm6)

## Additional Resources

- [Official Documentation](https://ui.shadcn.com)
- [Component Examples](https://ui.shadcn.com/examples)
- [GitHub Repository](https://github.com/shadcn-ui/ui)
- [Tailwind CSS Docs](https://tailwindcss.com/docs)
