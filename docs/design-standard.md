# Braxel Markets — Design Standard

_Source of truth: measured from the home page (`/`) at 1440×900 and 390×844 with
headless Chromium, plus the shared tokens in `src/globals.css`, `tailwind.config.ts`
and `src/components/terminal/ui.tsx`._

The home page is the reference. Every other route must match its typography,
sizes, spacing, buttons and cards. Do not introduce one-off styles: use the
type-role utilities (`t-hero`, `t-section`, `t-card`, `t-body`, `t-small`,
`t-label`), the CSS custom properties, and the shared components below.

## 1. Breakpoints & layout

| Token | Mobile (<768) | Desktop (≥768) | Wide (≥1536) |
| --- | --- | --- | --- |
| `--content-width` | 100% | 1360px | 1560px |
| Page gutter | 20px (`px-5`) | 40px | 40px |
| `--section-space` (vertical rhythm) | 56px | 96px | 112px |
| Sticky header height | 80px | 80px | 80px |

- `tailwind.config.ts` `container` = 1560px max width with 1.25rem padding.
- Section headings sit in a centred content column: `.landing-center-section > div`,
  `.landing-content` → `max-width: var(--content-width); margin-inline: auto`.
- Sections are separated by a hairline rule (`border-t border-white/10`).

## 2. Typography

Fonts (loaded in `src/globals.css`):
- **Playfair Display 700** — every heading (`h1`–`h4`) on the marketing surface.
- **Inter 400/500/600/700** — body, labels, buttons, navigation.
- **Manrope 500/600/700** — `.font-tech` (letter-spacing 0.1em), used for technical/eyebrow marks.

Type scale — one role per element kind, defined once as CSS variables and as
utility classes (`@layer utilities` in `src/globals.css`):

| Role | Class | Mobile | Desktop ≥768 | ≥1536 | Line-height | Font | Weight | Tracking |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Page title / hero (`h1`) | `t-hero` | 34px | 52px | 56px | 1.08 | Playfair Display | 700 | -0.035em (measured -1.82px @52) |
| Section title (`h2`) | `t-section` | 26px | 34px | 34px | 1.2 | Playfair Display | 700 | -0.02em |
| Card title (`h3`/`h4`) | `t-card` | 18px | 20px | 20px | 1.3 | Playfair Display | 700 | -0.02em |
| Price | `t-price` | 26px | 30px | 30px | 1.15 | Playfair Display | 700 | -0.02em |
| Body (`p`, `li`, `td`) | `t-body` | 16px | 16px | 16px | 1.6 | Inter | 400 | normal |
| Small / meta | `t-small` | 14px | 14px | 14px | 1.5 | Inter | 400 | normal |
| Label / eyebrow | `t-label` | 12px | 12px | 12px | 1.25 | Inter | 700 | 0.1em, uppercase |

Measured on the home page:
- `h1` = Playfair Display 700 / 52px / 59.8px line-height / white (`#fff`), 1440px.
  Mobile: 34px / 39.1px.
- `h2` = 34px / 39.1px, white.
- `h3` = 20px / 26px, white.
- Body copy = Inter 16px / 25.6px, colour `#E2E8F0` (slate-200) or `#E6E6E6`.
- Eyebrow labels ("01 / ABOUT BRAXEL") = 12px, weight 700, uppercase, letter-spacing
  1.2px (0.1em), colour `#94A3B8` (slate-400).

Floors (enforced by `npm run check:typography`):
- Nothing renders below 12px (`t-label` is the floor).
- Body copy ≥ 14px (16px by default).
- Form fields are 16px everywhere (pins mobile Safari zoom; `@media (max-width: 767px)`
  has `!important` overrides).

## 3. Colour palette

Measured from the rendered home page (frequency of use):

| Role | Value | Notes |
| --- | --- | --- |
| Page background (marketing) | `#000000` | body background |
| App / dashboard background | `#05070A` | near-black navy |
| Panel surface | `#0A0E15` | dashboard panels |
| Popover / dialog surface | `#080B12` | |
| Primary text | `#FFFFFF` | headings and strong copy |
| Body text | `#E2E8F0` / `#E6E6E6` | long-form paragraphs |
| Muted text / labels | `#94A3B8` | nav, eyebrows, meta |
| Secondary muted | `#CBD5E1` | |
| **Gold accent (primary)** | `#C5A059` (`rgb(197,160,89)`) | buttons, active borders, icons |
| Gold light | `#E4C980` | hover / highlight |
| Button text on gold | `#111111` / `#05070A` | |
| Hairline border | `rgba(255,255,255,0.06)`–`/0.15` | `border-white/10`, `border-white/15` |
| Error | `#EF4444` | |
| Legacy gold | `#D4AF37` | **deprecated** — appears in a few old selection tokens; do not use for new work |

> The premium dashboard palette (`#05070A` / `#0A0E15` / `#080B12`) is the same
> restrained institutional set used across the authenticated portal. Keep the
> gold accent `#C5A059` as the single accent.

## 4. Spacing & rhythm

- Section vertical padding = `--section-space` (56 / 96 / 112).
- Grid gaps: `--gap-lg` 24px, `--gap-md` 16px.
- Content measure: `--content-width` (1360/1560) for page sections; `--content-narrow`
  ~760px for prose / single-column forms.
- Cards use `--card-pad` (20px mobile / 24px desktop).

## 5. Buttons & controls

| Variant | Background | Text | Border | Height | Padding | Radius | Font |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Primary (gold) | `#C5A059` | `#111` / `#05070A` | none | `--control-h` (48 mobile / 44 desktop) | 0 20–28px | `0` (square) | Inter 600, 14–16px |
| Secondary / outline | transparent | `#fff` | 1px solid `#fff` (or `#C5A059` for plan CTA) | 44px | 0 28px | 0 | Inter 600 14px |
| Link-style | none | `#C5A059` hover | none | — | — | — | Inter 600 |

Measured home buttons: primary `rgb(197,160,89)` bg / `rgb(17,17,17)` text / 44px tall /
padding 0 28px (hero) and 0 20px (header) / `border-radius: 0`. Outline variant:
1px solid `#fff`, transparent, 44px, 0 28px.

- Control height token: `--control-h` = 48px mobile / 44px desktop (`.landing-button`).
- Every control has a `focus-visible` ring; method/selection cards use `aria-pressed`.
- Buttons never wrap below `--type-small`.

## 6. Cards

- Surface: transparent on black, or `#0A0E15`/`#080B12` in the dashboard.
- Border: 1px hairline `white/10`–`white/15` (or gold `/30` for emphasis).
- Radius: `0` (square) on marketing cards and panels; small radius only inside
  dashboard dialogs.
- Title = `t-card` (Playfair), body = `t-body`, meta = `t-label`.
- No consumer gradients, no oversized rounded cards.

## 7. Inputs & fields

- Font size 16px (mandatory; mobile zoom floor).
- `min-height: var(--control-h)`.
- Dark transparent background, hairline `white/15` border, `0` radius.
- Label = `t-label` (uppercase 12px) or `t-small`.
- Errors are text + icon, never colour-only.

## 8. Tables

- Header labels use `t-label` uppercase.
- Cells use `t-body`; numeric columns use tabular numerals.
- Row separators are hairline `white/10` rules.

## 9. Icons & illustrations

- Icon floor `--icon-size` 14px; common sizes 14 / 18 / 24 (`lucide-react`).
- Thin-line (`stroke-width` 1–1.5) line-art SVGs for empty states and explainer
  sections (see the homepage 3-step process illustrations).
- Icons are decorative → `aria-hidden="true"`; meaningful icons carry an
  accessible label.

## 10. Shared components & primitives

- `src/components/terminal/ui.tsx`: `SectionHeader` (eyebrow/title/hint, `level`
  prop — `level={1}` when it is the page title), `Panel`, `EmptyState`,
  `ErrorState`, `MetricCard`, `Skeleton`, `PanelSkeleton`, `InlineSpinner`.
- `src/components/ui/*`: shadcn primitives (`Button`, `Card`, `Input`, `Dialog`,
  `Accordion`, …). Prefer these over ad-hoc markup.
- `src/lib/planCta.ts` (`usePlanCta`) + `src/content/planCopy.ts` are the single
  source for plan CTAs and plan copy.
- `src/hooks/useDocumentMeta.ts` sets the browser title/description/OG tags on every
  route (including 404 and the operator pages).

## 11. Page checklist (every route)

1. Exactly one `<h1 className="t-hero">`; sections `h2.t-section`; card titles `h3.t-card`.
2. `useDocumentMeta(<key>)` is called (title + description + robots).
3. Sections use `--section-space` and the centred `--content-width` container.
4. Buttons and cards use the variants above; no raw `#D4AF37` and no one-off `text-[Npx]`.
5. Loading, empty and error states are themed (dark surface + spinner / message).
6. All copy exists in the 11 locales (`en pt it es fr de ru zh ja ar he`); `ar`/`he`
   render RTL with logical utilities (`ms/me/ps/pe`, `start/end`, `rtl:-scale-x-100`).
7. Verify at 1440 and 390: no horizontal overflow, no clipped text, no console
   errors, all links/buttons/forms work.

## 12. Contract gates

Run before any PR: `npm run check:i18n`, `check:typography` (needs a served build),
`check:no-hardcoded`, `check:accounts`, `check:auth`, `check:payments`,
`check:checkout`, `check:phase1`, `check:providers`, `check:activation`,
`check:security`, `check:chatbot`, `check:tradovate`, `check:dashboard`,
`check:profile`, plus `npm run lint`, `npx tsc --noEmit`, and `npm run build`.
