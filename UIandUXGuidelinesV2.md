# DESIGN.md

A design guideline for any interface: web, Android or anything else. The goal is a quiet, modern, minimal UI that looks like someone made decisions about this particular product.

**If you are an AI building from this file:** these rules override your defaults and the defaults of any component library. When the brief or an existing brand says something different, the brief wins.

---

## 0. Before writing any code

A UI looks generated when nobody chose anything. So choose first. Write this block, show it to the user, and save it in the project (`DESIGN-DECISIONS.md`):

```
Product:   what it is, who uses it, what they do most often
Screen(s): landing | app/dashboard | content | form/auth | mobile
Font:      one row from section 2, plus one sentence why
Accent:    one option from section 3, or the brand color
Shape:     Crisp | Square | Round (section 5)
Density:   Compact | Regular | Open (section 4)
Icons:     one set (section 6), or none
Subject:   one thing from this product's own world the UI can show
           (real data, a real screenshot, a photo, a ticket, a map, a timetable)
```

Rules:
- If a project already has this block, reuse it. Do not re-pick.
- Do not copy the block from a previous, unrelated project.
- If the brief does not settle font or accent, propose one and ask. Do not fall back silently.
- **Ask before adding any dependency** (component kit, icon set, animation, chart or form library). Suggest one, say why in a line, and wait.

## 1. Principles

1. **Content first.** The biggest, clearest thing on screen is what the user came for.
2. **One accent, one primary action per view.**
3. **Space before lines, lines before boxes, boxes before shadows.**
4. **Both themes, always.** A screen is not done until light and dark both work.
5. **Every element answers "why is this here?"** If it cannot, delete it.
6. **Removing decoration is half the job.** Fill the room with real content and clear scale, not with a new ornament. An empty, gray, thin page also looks generated.

## 2. Typography

### Do not use by default
Inter, Geist, Roboto, Arial, Open Sans, Lato, Montserrat, Poppins, Space Grotesk, DM Sans, Instrument Serif, Fraunces, Playfair Display, Syne.
These are good fonts. They are listed because AI tools reach for them without thinking. Use one only if the brand or the user names it.

### Pick one row

| Product feel | UI and body | Headings | Source |
|---|---|---|---|
| Neutral tool (default) | Schibsted Grotesk | same | Google Fonts |
| Friendly, consumer | Figtree | same | Google Fonts |
| Plain, civic, forms-heavy | Public Sans | same | Google Fonts |
| Technical, data-heavy | IBM Plex Sans | same | Google Fonts |
| Calm product or portfolio | Switzer | same | Fontshare |
| Reading-heavy, editorial | Source Sans 3 | Source Serif 4 | Google Fonts |
| Accessibility first | Atkinson Hyperlegible Next | same | Google Fonts |

- Two families at most. One is normal.
- Self-host (`@fontsource-variable/*` or the font files on web, `res/font` on Android). Font packages are the one dependency you may add without asking. Check the font covers the languages you need.
- **No monospace** except code, terminals and IDs people copy. For aligned numbers use `tabular-nums`.
- No serif in dashboards or settings.

### Scale

| Role | Web px / line height | Android sp | Weight |
|---|---|---|---|
| Display (landing only) | clamp(40, 6vw, 72) / 1.05 | 40 | 600 |
| Page title | 28 / 1.2 | 28 | 600 |
| Section title | 20 / 1.3 | 20 | 600 |
| Body | 16 / 1.55 | 16 | 400 |
| UI (buttons, tables, nav) | 14 / 1.45 | 14 | 400 or 500 |
| Small (meta) | 13 / 1.4 | 12 | 400 |

- Weights: 400, 500, 600. No 700+ unless the brand needs it.
- Letter spacing: -0.02em on display and page title, 0 elsewhere.
- Line length: 45 to 75 characters. Headlines fit in two lines at every width.
- Left aligned. Sentence case.
- No all-caps tracked labels, no small "eyebrow" line above headings, no gradient text, no single headline word in another color, italic or serif.

## 3. Color

### Neutrals: two themes, one set of names

| Token | Light | Dark | Use |
|---|---|---|---|
| `bg` | #FFFFFF | #141516 | page |
| `surface` | #F3F4F5 | #1D1F21 | panels, sidebar, table header |
| `raised` | #FFFFFF | #26282B | menus, dialogs, sheets |
| `text` | #18191B | #E9EAEC | headings and body |
| `muted` | #53575E | #A9ADB3 | secondary text |
| `subtle` | #666A71 | #92969D | meta, placeholders |
| `line` | #DFE1E4 | #313438 | decorative dividers |
| `control` | #83878E | #71767D | input and secondary button borders |
| `danger` | #B3261E | #FF9C93 | errors |
| `success` | #1B6E3C | #7FD19B | confirmations |
| `warning` | #855400 | #E8BC6A | cautions |

### Accent: pick one

| Name | Light | Dark | Text on it (light / dark) |
|---|---|---|---|
| Ink (no hue, the quietest) | #18191B | #E9EAEC | #FFFFFF / #141516 |
| Cobalt | #2649C4 | #9AAEF5 | #FFFFFF / #141516 |
| Petrol | #0E6370 | #6FC3CF | #FFFFFF / #141516 |
| Mulberry | #8A2D68 | #E49BC6 | #FFFFFF / #141516 |

A brand color beats these. Make a lighter, less saturated version for dark, and check contrast in both.

- The accent appears on the primary action, links, focus and selection. Nothing else.
- Status colors mean status. Never decoration.
- **Banned by default:** purple/indigo gradients, any gradient as background or on buttons and text, neon on near-black, warm cream with terracotta or sage, glows, colored shadows.
- Text contrast 4.5:1 or higher (3:1 for text 24px and up). Control borders and focus rings 3:1.

### Theme behavior
- Default follows the system. Offer **System / Light / Dark** and remember the choice.
- Components use token names only. No raw hex, no `neutral-900`, no scattered `dark:` classes.
- Dark is not inverted light: higher surfaces get **lighter**, shadows mostly disappear, saturated colors are softened.
- Logos, charts, images and illustrations need checking in both themes.
- No flash of the wrong theme on load.

## 4. Spacing and layout

Scale (px on web, dp on Android): **4, 8, 12, 16, 24, 32, 48, 64, 96, 128**. Nothing in between.

| | Compact (tools) | Regular | Open (marketing) |
|---|---|---|---|
| Control height, web | 32 | 40 | 44 |
| Padding in containers | 12 | 16 to 24 | 24 to 32 |
| Between sections | 32 | 48 | 96 to 128 |
| Table / list row | 36 | 44 | 56 |

- Space shows grouping: inside a group is tight, between groups is clearly bigger. The same gap everywhere is a tell.
- One grid. Text blocks share two or three left edges.
- Mobile side margin 16 to 20. Touch targets 48dp on Android, 44px on touch web.
- Negative space needs a focal point. One dominant thing per screen.

### Structure by screen
- **Landing:** show the product or subject itself in the first screen. State what it is and what it does in plain words. Each section gets its own composition. Delete sections that make no claim.
- **Dashboard:** start with the user's own items and what needs doing. A chart only if it changes a decision. No row of four stat cards by reflex.
- **Settings and forms:** one column, max 640px, labels above fields, errors next to the field.
- **Content:** text column max 68ch, navigation quiet.
- **Mobile:** design it as its own layout. Primary action within thumb reach.

### Do not
Centered hero + two buttons + three feature cards. Bento grids. Cards inside cards. Cards around everything. A pill badge above the headline. "01 / 02 / 03" numbering on things that are not steps. Logo clouds, testimonials or stats you do not actually have. Fake browser frames and fake dashboards made of gray bars.

## 5. Shape, borders, depth

Pick **one** profile for the whole project:

| Profile | Controls | Containers | Dialogs and sheets | Suits |
|---|---|---|---|---|
| **Crisp** (default) | 4 | 6 | 8 | tools, dashboards |
| **Square** | 0 | 0 | 4 | editorial, portfolio |
| **Round** | full | 12 | 20 | consumer mobile |

- Do not use 12 to 16px on everything (`rounded-xl`, `rounded-2xl` by reflex).
- Nested corners: inner radius = outer radius minus the gap, never below 0.
- Separate areas with space or a `surface` tone step. A 1px `line` is for tables, lists and real boundaries, not around every block or between every section.
- No thick colored stripe on one side of a card. No border plus large soft shadow on the same element.
- Shadows only on things that float (menu, dialog, dragged item). No glassmorphism or decorative blur.

## 6. Icons and images

- One set, one stroke weight, sizes 16 / 20 / 24. Suggest: **Phosphor** or **Tabler** on web, **Material Symbols** on Android. Use Lucide only if already in the project.
- An icon must carry meaning (action, status, object type). Icon-only buttons need an accessible label.
- No icon in a tinted rounded square. No icon on top of each feature. No sparkles, lightning, rocket or brain to mean "AI" or "fast". No emoji as UI.
- Never hand-draw icon paths or invent a logo from a colored square with initials.
- Images: real screenshots, real photos, real data. No 3D blobs, abstract shapes or generic AI illustrations. If there is no image, use type and space.

## 7. Components

- **Buttons:** one filled (accent) per view. Secondary has a `control` border. Tertiary is text. Labels say what happens ("Save changes", not "Submit"). No arrow on every button.
- **Inputs:** visible label, `control` border, placeholder is never the label.
- **Lists and tables before cards.** Use cards only for separate objects the user can open or move.
- **Dialogs:** only for decisions that block. Otherwise inline or a side panel. Prefer undo to "Are you sure?".
- **Every component has:** default, hover, pressed, focus-visible, disabled, loading.
- **Every data view has:** loading (skeleton shaped like the content), empty (what this is and one action), error (what happened and how to fix it), and long-content behavior.

## 8. Motion

- Only to show cause and effect: press, open, close, reorder, save.
- 120 to 200ms for controls, 200 to 300ms for panels. Ease out. Animate `opacity` and `transform`.
- No fade-up on scroll, staggered card entrances, hover lift or scale, bounce, count-up numbers, typewriter headlines, floating blobs.
- Respect `prefers-reduced-motion` (Android: the system animator scale).

## 9. Words

- Short and specific. Name the thing and the action.
- No "Seamless", "Effortless", "Supercharge", "Unlock", "Elevate", "Next-generation", "All-in-one".
- No em dashes in UI copy, no chains of middle dots, no `//` or `>_` decoration.
- No filler such as "Built with love" or status lights that are never off.
- Never invent numbers, customers, quotes or reviews. Mark sample data as sample.

## 10. Web (Tailwind CSS v4)

Use Tailwind for all web work, in any framework (Svelte, React, Vue, Astro, plain HTML). This block is the single source for both themes. Swap the font and accent to match the decision block.

```css
@import "tailwindcss";
@import "@fontsource-variable/schibsted-grotesk"; /* npm i, or your chosen font */

:root {
  color-scheme: light dark;
  --bg: light-dark(#ffffff, #141516);
  --surface: light-dark(#f3f4f5, #1d1f21);
  --raised: light-dark(#ffffff, #26282b);
  --text: light-dark(#18191b, #e9eaec);
  --muted: light-dark(#53575e, #a9adb3);
  --subtle: light-dark(#666a71, #92969d);
  --line: light-dark(#dfe1e4, #313438);
  --control: light-dark(#83878e, #71767d);
  --accent: light-dark(#2649c4, #9aaef5);
  --on-accent: light-dark(#ffffff, #141516);
  --danger: light-dark(#b3261e, #ff9c93);
  --success: light-dark(#1b6e3c, #7fd19b);
  --warning: light-dark(#855400, #e8bc6a);
  --scrim: light-dark(rgb(0 0 0 / 0.4), rgb(0 0 0 / 0.6));
}
:root[data-theme="light"] { color-scheme: light; }
:root[data-theme="dark"]  { color-scheme: dark; }

@theme inline {
  --color-*: initial;            /* removes Tailwind's palette on purpose */
  --color-transparent: transparent;
  --color-current: currentColor;
  --color-bg: var(--bg);
  --color-surface: var(--surface);
  --color-raised: var(--raised);
  --color-text: var(--text);
  --color-muted: var(--muted);
  --color-subtle: var(--subtle);
  --color-line: var(--line);
  --color-control: var(--control);
  --color-accent: var(--accent);
  --color-on-accent: var(--on-accent);
  --color-danger: var(--danger);
  --color-success: var(--success);
  --color-warning: var(--warning);
  --color-scrim: var(--scrim);      /* dialog backdrop: bg-scrim */

  --font-sans: "Schibsted Grotesk Variable", system-ui, sans-serif;

  --radius-*: initial;           /* Crisp profile */
  --radius-control: 4px;
  --radius-box: 6px;
  --radius-overlay: 8px;
}

@layer base {
  body { background: var(--bg); color: var(--text); font-family: var(--font-sans); }
  :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
}
```

Put this in `<head>` before the stylesheet so a saved choice applies with no flash:

```html
<script>
  try {
    const t = localStorage.getItem("theme");
    if (t === "light" || t === "dark") document.documentElement.dataset.theme = t;
  } catch {}
</script>
```

The theme switch sets `data-theme` and `localStorage.theme`. "System" removes both.

`light-dark()` needs browsers from 2024 onward. Tell the user if the project must support older ones.

```html
<!-- primary -->
<button class="h-10 rounded-control bg-accent px-4 text-sm font-medium text-on-accent hover:opacity-90 active:opacity-80 disabled:opacity-40">Save changes</button>
<!-- secondary -->
<button class="h-10 rounded-control border border-control px-4 text-sm font-medium text-text hover:bg-surface">Cancel</button>
<!-- input -->
<input class="h-10 w-full rounded-control border border-control bg-bg px-3 text-base text-text placeholder:text-subtle">
```

**Component libraries:** do not install one without asking. Good things to suggest for behavior without a forced look: Bits UI (Svelte), Base UI or Radix (React). If shadcn or shadcn-svelte is used, replace its color, radius and font tokens with these. Never ship its default theme.

## 11. Android (Jetpack Compose)

- Keep platform behavior: system back, edge-to-edge insets, 48dp targets, predictive back, font scaling.
- Map tokens to a custom `lightColorScheme` and `darkColorScheme`, chosen with `isSystemInDarkTheme()` plus a saved System/Light/Dark setting.
- **Do not ship the default Material theme.** Set color, typography and shapes. Set every role your components use (including `surfaceContainer*`), or default purple leaks through.
- Dynamic (wallpaper) color off unless the user asks for it.

| Token | Material 3 role |
|---|---|
| bg | `background`, `surface` |
| surface | `surfaceContainer`, `surfaceContainerLow` |
| raised | `surfaceContainerHigh`, `surfaceContainerHighest` |
| text | `onBackground`, `onSurface` |
| muted | `onSurfaceVariant` |
| line | `outlineVariant` |
| control | `outline` |
| accent / on-accent | `primary` / `onPrimary` |
| danger | `error` |

`success`, `warning` and `subtle` have no Material role: provide them through your own `CompositionLocal`.

Other platforms: keep the same token names and rules, and follow that platform's navigation conventions.

## 12. Check before you hand it over

Run the UI and look at it. Screenshot **light and dark**, at phone width and desktop width.

- [ ] Both themes: every text, border, icon, chart and focus ring is visible
- [ ] Fonts really loaded (not silently falling back)
- [ ] One primary action per view
- [ ] No item from the "Do not" lists, unless the user asked for it
- [ ] Keyboard or screen reader can reach everything, focus is visible
- [ ] Empty, loading, error and long-text states exist
- [ ] 200% text size does not break the layout
- [ ] The swap test: put a competitor's name on the screen. If nothing looks wrong, add what is specific to this product

Report what you checked and what you could not.

## Keeping this file honest

AI defaults move. Purple gradients gave way to cream with a serif, and that became a tell too. Do not dodge one cliché by adopting the next one. A common choice made for a stated reason is fine; an unchosen one is not. Review the banned lists every few months.