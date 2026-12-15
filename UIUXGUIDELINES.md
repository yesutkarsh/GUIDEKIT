# Design System: Minimal Dark

A quiet, near-black, type-led style built with Tailwind only. No component library look, no decoration. Structure comes from spacing, hairlines and type size, not from boxes, gradients or color.

## Principles

1. **Type does the work.** Hierarchy comes from size and color (white > gray), not bold weights or boxes.
2. **One accent: white.** The single primary action is a white button. Everything else is gray.
3. **Hairlines over cards.** On marketing pages, separate content with 1px borders, not rounded boxes.
4. **Left-aligned.** Centered layouts are reserved for auth/modal screens.
5. **Quiet motion.** Only color/opacity transitions. No glows, no scale, no bounce.

## Colors

Only the Tailwind `neutral` scale, plus one status color.

| Role | Class | Hex |
|---|---|---|
| Page background | `bg-neutral-950` | #0a0a0a |
| Card / panel surface (app UI) | `bg-neutral-900/60` | |
| Input background | `bg-neutral-950` | #0a0a0a |
| Headings, primary text | `text-white` | #ffffff |
| Body text | `text-neutral-300` | #d4d4d4 |
| Secondary text, descriptions | `text-neutral-500` | #737373 |
| Meta, mono labels | `text-neutral-600` | #525252 |
| Faint (numbers, footer) | `text-neutral-700` | #404040 |
| Hairline (marketing) | `border-neutral-900` | #171717 |
| Border (cards, inputs, app UI) | `border-neutral-800` | #262626 |
| Primary button | `bg-white text-neutral-950` | |
| Primary button hover | `hover:bg-neutral-200` | |
| Error text | `text-red-300` / `text-red-400` | |
| Error surface | `border-red-900/60 bg-red-950/40` | |

Note: the background is `neutral-950` (#0a0a0a), not pure `#000`. It looks black but avoids harsh contrast on screens.

Optional: a single emerald touch (`text-emerald-400`) for one status or link. Never more than one accent.

## Typography

- **Sans:** Geist or Inter (set once in the root layout). Use `antialiased` on the page wrapper.
- **Mono:** `font-mono` only for small labels, numbering, specs and status lines.
- **Max weight is `font-medium`.** Avoid `font-bold` and `font-extrabold`.

| Use | Classes |
|---|---|
| Hero heading | `text-4xl sm:text-5xl font-medium leading-[1.1] tracking-tight text-white` |
| Page title (app) | `text-2xl font-semibold tracking-tight text-white` |
| Section/card title | `text-sm font-medium text-white` (or `text-base font-semibold` in app cards) |
| Body / lead | `text-base leading-relaxed text-neutral-500` |
| Small body | `text-sm leading-relaxed text-neutral-500` |
| Mono label | `font-mono text-xs text-neutral-600` |
| Form label | `text-xs font-medium text-neutral-400` |

## Layout and spacing

- Page container: `mx-auto w-full max-w-5xl px-6` (use `max-w-2xl` for settings, `max-w-sm`/`max-w-md` for auth and modals).
- Hero: `pb-24 pt-28 sm:pt-36`.
- Content sections: `py-10`, separated by `border-t border-neutral-900`.
- Multi-column rows: `md:grid-cols-3 md:divide-x md:divide-neutral-900`, with `md:pr-8`, `md:px-8`, `md:pl-8` on the columns.
- Header height: `h-14`.

## Radius

- Buttons (marketing): `rounded-md`
- Inputs and buttons (app): `rounded-lg`
- Cards, modals, auth card: `rounded-2xl`
- No fully round pills.

## Components

**Primary button**
```
inline-flex items-center justify-center gap-2 rounded-md bg-white px-4 py-2.5 text-sm font-medium text-neutral-950 transition-colors hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40
```

**Secondary button**
```
rounded-lg border border-neutral-800 bg-transparent px-4 py-2 text-sm font-medium text-neutral-300 transition hover:bg-neutral-800 hover:text-white
```

**Text link**
```
text-sm text-neutral-500 transition-colors hover:text-white
```

**Input**
```
w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-neutral-600 focus:border-neutral-600 focus:ring-2 focus:ring-neutral-700/50 disabled:cursor-not-allowed disabled:opacity-50
```

**Card (app UI only)**
```
rounded-2xl border border-neutral-800 bg-neutral-900/60 p-6
```

**Read-only field**
```
flex flex-col gap-1 rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2.5
```

**Error banner**
```
flex items-start gap-2 rounded-lg border border-red-900/60 bg-red-950/40 px-3 py-2.5 text-sm text-red-300
```

**Modal**
Backdrop `bg-black/70 backdrop-blur-sm`, dialog `max-w-md rounded-2xl border border-neutral-800 bg-neutral-900 shadow-2xl shadow-black/50`, footer separated by `border-t border-neutral-800`.

## What to avoid

These are the habits that make a UI look AI-generated:

- Gradient text on headings
- Pill badges announcing "New" or "Live"
- Glow or colored shadows on buttons
- Colored icon tiles (a rounded square with a tinted icon)
- Three identical rounded cards in a row
- Everything centered
- Rainbow accents (green + amber + blue together)
- A logo made of a colored square with initials
- Bold, heavy headings
- Scale, bounce or spring animations on hover
- Emoji or icons used as decoration on every item
- Purple/blue gradients as backgrounds

## Rules of thumb

- If you want to add color, don't. Try size, spacing or a hairline first.
- One white button per screen. Everything else is gray text or a bordered button.
- Icons are optional. Use them only when they carry meaning (a loader, an alert, an arrow on a CTA).
- Marketing pages use hairlines and open space. App screens may use bordered cards.
- Keep copy short and plain. Sentence case, not Title Case.
- Always set the page background on the wrapper (`bg-neutral-950`) so the page doesn't depend on global CSS.

## Tailwind v4 tokens (optional)

To reuse across projects, define the roles once:

```css
@import "tailwindcss";

@theme {
  --color-bg: #0a0a0a;
  --color-surface: #171717;
  --color-border: #262626;
  --color-hairline: #171717;
  --color-text: #d4d4d4;
  --color-text-muted: #737373;
  --color-text-faint: #525252;
  --font-sans: "Geist", "Inter", system-ui, sans-serif;
  --font-mono: "Geist Mono", ui-monospace, monospace;
}
```