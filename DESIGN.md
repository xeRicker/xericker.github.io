---
name: BURBONE
description: A dark, warm-charcoal operations console for a two-truck burger business, lit by a single burnt-orange heat source.
colors:
  grill-orange: "#D4521A"
  grill-orange-hover: "#E76A32"
  grill-orange-pressed: "#B74112"
  grill-orange-fill: "#E76A32"
  grill-orange-fill-hover: "color-mix(in srgb, var(--brand-primary-hover) 84%, var(--app-text))"
  ember-wash: "rgba(212, 82, 26, 0.14)"
  ember-soft: "#3A2118"
  ember-deeper: "#2A1A15"
  charcoal-shell: "#151312"
  charcoal-surface: "#1F1B19"
  charcoal-raised: "#28221F"
  charcoal-overlay: "#302824"
  hairline: "rgba(255, 244, 238, 0.14)"
  hairline-strong: "rgba(255, 244, 238, 0.24)"
  bone-white: "#F2ECE8"
  bone-muted: "#C8BAB3"
  bone-dim: "#A3948B"
  lettuce-green: "#7DCE82"
  lettuce-deep: "#1D2D1F"
  tomato-red: "#FF8F82"
  tomato-deep: "#3A1D18"
  glovo-gold: "#F6C85F"
  glovo-deep: "#332714"
  ticket-blue: "#7AB8FF"
  ticket-deep: "#1B2838"
  beet-violet: "#C58CFF"
  iced-cyan: "#9DD9EE"
typography:
  display:
    fontFamily: "Segoe UI, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "24px"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "normal"
  headline:
    fontFamily: "Segoe UI, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "0.02em"
  title:
    fontFamily: "Segoe UI, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "14px"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "0.02em"
  body:
    fontFamily: "Segoe UI, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
  label:
    fontFamily: "Segoe UI, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "12px"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "0.02em"
rounded:
  sm: "6px"
  md: "12px"
  pill: "999px"
spacing:
  space-1: "4px"
  space-2: "8px"
  space-3: "12px"
  space-4: "16px"
  space-5: "20px"
  space-6: "24px"
components:
  button-primary:
    backgroundColor: "{colors.grill-orange-fill}"
    textColor: "{colors.charcoal-shell}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.grill-orange-fill-hover}"
  button-primary-pressed:
    backgroundColor: "{colors.grill-orange-pressed}"
  button-secondary:
    backgroundColor: "{colors.charcoal-raised}"
    textColor: "{colors.bone-white}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
    height: "44px"
  button-secondary-hover:
    backgroundColor: "{colors.charcoal-overlay}"
  button-pill:
    backgroundColor: "{colors.charcoal-raised}"
    textColor: "{colors.bone-muted}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "8px 16px"
    height: "44px"
  button-pill-active:
    backgroundColor: "{colors.grill-orange-fill}"
    textColor: "{colors.charcoal-shell}"
  fab:
    backgroundColor: "{colors.grill-orange-fill}"
    textColor: "{colors.charcoal-shell}"
    typography: "{typography.headline}"
    rounded: "{rounded.pill}"
    padding: "16px 24px"
  icon-button:
    backgroundColor: "{colors.charcoal-surface}"
    textColor: "{colors.bone-white}"
    rounded: "{rounded.sm}"
    size: "44px"
  chip:
    backgroundColor: "{colors.charcoal-raised}"
    textColor: "{colors.bone-muted}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "4px 8px"
  chip-ember:
    backgroundColor: "{colors.ember-soft}"
    textColor: "{colors.grill-orange-hover}"
    rounded: "{rounded.pill}"
  input:
    backgroundColor: "{colors.charcoal-raised}"
    textColor: "{colors.bone-white}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "8px 12px"
    height: "44px"
  input-money:
    backgroundColor: "{colors.charcoal-raised}"
    textColor: "{colors.bone-white}"
    typography: "{typography.display}"
    rounded: "{rounded.sm}"
    height: "52px"
  card:
    backgroundColor: "{colors.charcoal-surface}"
    textColor: "{colors.bone-white}"
    rounded: "{rounded.md}"
    padding: "24px"
  tile:
    backgroundColor: "{colors.charcoal-raised}"
    textColor: "{colors.bone-white}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  state-switch-on:
    backgroundColor: "{colors.lettuce-green}"
    textColor: "{colors.charcoal-shell}"
    rounded: "{rounded.sm}"
    height: "44px"
  state-switch-off:
    backgroundColor: "{colors.charcoal-raised}"
    textColor: "{colors.bone-muted}"
    rounded: "{rounded.sm}"
    height: "44px"
  dialog-button-primary:
    backgroundColor: "{colors.grill-orange-fill}"
    textColor: "{colors.charcoal-shell}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
  dialog-button-danger:
    backgroundColor: "{colors.tomato-red}"
    textColor: "{colors.charcoal-shell}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
---

# Design System: BURBONE

<!-- impeccable:design-map -->
Name: BURBONE
Colors: grill-orange #D4521A, grill-orange-hover #E76A32, grill-orange-pressed #B74112, grill-orange-fill #E76A32, grill-orange-fill-hover color-mix(in srgb, var(--brand-primary-hover) 84%, var(--app-text)) (+22 more in the frontmatter)
Fonts: Segoe UI (display, headline, title, body, label)
Spacing: space-1 4px, space-2 8px, space-3 12px, space-4 16px, space-5 20px, space-6 24px
Radius: sm 6px, md 12px, pill 999px
North Star: "The Ember Console"
Rules:
- The One Ember Rule. Grill Orange and its washes cover roughly a tenth of any screen or less.
- The No New Hex Rule. New tints are made with `color-mix()` from a palette value and an existing surface — never a new literal colour outside this file.
- (+14 more)
Elevation:
- Seam: 0 1px 1px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 244, 238, 0.04)
- Overlay: 0 12px 28px rgba(0, 0, 0, 0.46), 0 0 0 1px var(--app-border)
- Ember Glow: 0 4px 15px var(--primary-glow)
- Success Glow: 0 0 18px color-mix(in srgb, var(--success-color) 22%, transparent)
- Focus Ring: 0 0 0 2px var(--primary-hover)
- Scrim: background: color-mix(in srgb, var(--bg-color) 78%, transparent)
Don't:
- Don't introduce a hex, `rgb()` or `hsl()` literal outside `css/theme/palette.css`.
- Don't add a text webfont, a second family or a mono face; the system stack plus Material Symbols is the whole type budget.
- Don't lift surfaces on hover, add ambient shadows to cards, or animate `transform` on buttons and rows — the overrides deliberately strip these.
- Don't use Glovo Gold as a general highlight, or Lettuce Green / Tomato Red for anything other than success/money and destructive/negative.
- Don't put cards inside cards; repeated content inside a card is a tile, a row or a list item.
- Don't use native `alert`/`confirm`/`prompt`, or native `select`/`date`/`time` popups — the custom control layer owns those interactions.
- Don't render a value below 12px, or set a label in body weight; labels are 12px/700 with 0.02em tracking.
- Don't reach for a fifth type size, a third weight, a gradient, a backdrop blur or a stacked shadow to solve a density or emphasis problem.
- Don't add a second floating action on the generator or hide the fixed action bar to make room for content.
Map: index.html
Map: admin.html
Map: css/theme/palette.css
Full: .impeccable/design-full.md (read a section when you need its detail)
