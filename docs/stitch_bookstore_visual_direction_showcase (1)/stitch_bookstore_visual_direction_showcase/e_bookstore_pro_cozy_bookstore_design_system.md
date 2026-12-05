---
name: "E-Bookstore Pro — Cozy Bookstore"
description: "Warm, calm independent bookshop design system built around cream paper surfaces, forest green accents, and typographic genre-coded book covers."
---

## Overview

E-Bookstore Pro is an independent digital bookstore designed for thoughtful readers like Anna, who browses on her phone in the evening and purchases on her laptop at weekends. The interface evokes a calm, sunlit European bookshop: warm cream paper surfaces, deep ink typography, a single muted forest green accent, and generous whitespace. Every interaction is unhurried, clear, and free of clutter or marketing noise.

## Colors

The palette pairs a warm cream paper ground (`#F7F3EB`) and deep ink text (`#1E1B18`) with a muted forest green primary (`#0B3324` / `#244A39`) and subtle sage/parchment containers. Seven genre color pairs (`genre-*` and `genre-*-sub`) provide solid or two-tone typographic book cover blocks with guaranteed WCAG AA contrast against cream ink.

```yaml
colors:
  genre-fiction: "#2C4A3E"
  genre-fiction-sub: "#1E352C"
  genre-arch: "#6E5A47"
  genre-arch-sub: "#524132"
  genre-essays: "#7A3E3E"
  genre-essays-sub: "#5E2B2B"
  genre-phil: "#394659"
  genre-phil-sub: "#293444"
  genre-history: "#6B5636"
  genre-history-sub: "#503F25"
  genre-poetry: "#584B63"
  genre-poetry-sub: "#41364A"
  genre-science: "#2F525C"
  genre-science-sub: "#203C44"
  paper-ink: "#F7F3EB"
  light:
    primary: "#0B3324"
    on-primary: "#FFFFFF"
    primary-container: "#244A39"
    on-primary-container: "#E3EBE6"
    secondary: "#536259"
    on-secondary: "#FFFFFF"
    secondary-container: "#E3EBE6"
    on-secondary-container: "#1E1B18"
    tertiary: "#472221"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#613736"
    on-tertiary-container: "#FFEDEB"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F7F3EB"
    on-background: "#1E1B18"
    surface: "#F7F3EB"
    surface-dim: "#DFD8CA"
    surface-bright: "#FAF7F0"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#EFE9DD"
    surface-container: "#E8E1D3"
    surface-container-high: "#DFD8CA"
    surface-container-highest: "#D6CEBF"
    on-surface: "#1E1B18"
    surface-variant: "#E3EBE6"
    on-surface-variant: "#4A443D"
    outline: "#635B52"
    outline-variant: "#DFD8CA"
    inverse-surface: "#2F312F"
    inverse-on-surface: "#F7F3EB"
    inverse-primary: "#A6D0B9"
  dark:
    primary: "#A6D0B9"
    on-primary: "#0F3727"
    primary-container: "#244A39"
    on-primary-container: "#E3EBE6"
    secondary: "#BACAC0"
    on-secondary: "#25342C"
    secondary-container: "#3E4C44"
    on-secondary-container: "#E3EBE6"
    tertiary: "#F4B8B5"
    on-tertiary: "#4C2525"
    tertiary-container: "#613736"
    on-tertiary-container: "#FFEDEB"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#161816"
    on-background: "#E8E4DC"
    surface: "#161816"
    surface-dim: "#121412"
    surface-bright: "#2A2D2A"
    surface-container-lowest: "#0E100E"
    surface-container-low: "#1E211E"
    surface-container: "#242724"
    surface-container-high: "#2E312E"
    surface-container-highest: "#383B38"
    on-surface: "#E8E4DC"
    surface-variant: "#383D39"
    on-surface-variant: "#C7C2B8"
    outline: "#9B948A"
    outline-variant: "#3D423E"
    inverse-surface: "#E8E4DC"
    inverse-on-surface: "#1E1B18"
    inverse-primary: "#244A39"
```

## Typography

**Newsreader** brings literary warmth to page headlines and typographic book cover titles. **Lato** handles all UI copy, navigation, and metadata with a minimum body size of `16px` for effortless evening reading. **Red Hat Mono** is reserved for tabular order references or ISBN metadata.

```yaml
typography:
  display-lg:
    fontFamily: "Newsreader"
    fontSize: 40px
    fontWeight: 500
    lineHeight: 48px
    letterSpacing: -0.4px
  display-lg-mobile:
    fontFamily: "Newsreader"
    fontSize: 30px
    fontWeight: 500
    lineHeight: 36px
    letterSpacing: -0.2px
  headline-lg:
    fontFamily: "Newsreader"
    fontSize: 28px
    fontWeight: 500
    lineHeight: 34px
    letterSpacing: -0.2px
  headline-md:
    fontFamily: "Newsreader"
    fontSize: 22px
    fontWeight: 500
    lineHeight: 28px
    letterSpacing: 0px
  headline-sm:
    fontFamily: "Newsreader"
    fontSize: 18px
    fontWeight: 500
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Lato"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  body-md:
    fontFamily: "Lato"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Lato"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 22px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Lato"
    fontSize: 14px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Lato"
    fontSize: 12px
    fontWeight: 700
    lineHeight: 16px
    letterSpacing: 0.6px
  mono-md:
    fontFamily: "Red Hat Mono"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop screens use a centered 1280px max-width container with 32px horizontal padding and a 4-column catalog grid. Mobile screens use a fluid single- or two-column layout with 16px horizontal padding. Every interactive control (buttons, chips, links, inputs) maintains a minimum 44px touch target height.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 32px
```

## Elevation & Depth

Hierarchy relies on tonal paper shifts (`surface` to `surface-container-low`) and 1px hairline `outline-variant` borders rather than heavy drop shadows. Book covers carry a subtle `shadow-sm` lift to feel like physical objects resting on paper.

## Shapes

Corners are soft and approachable: `full` pills for genre chips and primary action buttons, `md` (8px) for typographic book covers, and `lg` (12px) for cards and feedback banners.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 8px
  lg: 12px
  xl: 16px
  full: 9999px
```

## Motion & Micro-interaction

Interactions respond within 150ms using `ease-out` transitions on background color, border color, and subtle opacity changes. Cart confirmation feedback appears smoothly inline or as a calm toast without blocking the reader.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

Warm, plain-spoken, and respectful of the reader's time. All UI copy is in English; all prices use German euro formatting (e.g., `14,99 €`) with `tabular-nums`. Action labels use clear verbs (`Add to cart`, `View cart`, `Proceed to checkout`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Searchbar** → `@components/searchbar.html` — `searchbar-standard`, `searchbar-with-suggestions`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`

## Do's and Don'ts

- **Do** render every book cover as a solid or two-tone typographic color block based on genre, with the title in `Newsreader` serif and author in small caps.
- **Do** include the persistent header (`E-Bookstore Pro` left, `"Search by title or author"` center, cart icon with count badge and `"Log in"` right) and discreet footer (`"Demo store – payments run in Stripe test mode."`) on every page.
- **Do** ensure body text is at least `16px`, tap targets are at least `44px`, and every interactive element has a visible focus ring (`focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2`).
- **Don't** include photos on book covers, star ratings, reviews, wishlists, book detail pages, recommendations carousels, newsletter pop-ups, social login, promo banners, or shipping/tax information.
