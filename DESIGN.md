---
name: GringoTell
description: Assisted arrival in Rio with a named specialist and a closed price.
colors:
  ink: "#10262f"
  ground: "#f1f5f3"
  surface: "#ffffff"
  muted: "#4a6069"
  line: "#d3dfe0"
  line-strong: "#7a8f97"
  brand: "#0b5c7d"
  brand-dark: "#084560"
  brand-soft: "#e0eef3"
  route: "#0a84e0"
  route-start: "#00b8c8"
  route-strong: "#0b66d8"
  route-soft: "#d8edfb"
  night: "#0a2f3d"
  success: "#1b6b47"
  danger: "#b42318"
  warning: "#855600"
  warning-soft: "#fff2d4"
typography:
  headline:
    fontFamily: "Hanken Grotesk, Segoe UI, sans-serif"
    fontSize: "clamp(2rem, 4vw, 3.25rem)"
    fontWeight: 700
    lineHeight: 1.06
    letterSpacing: "-0.03em"
  section:
    fontFamily: "Hanken Grotesk, Segoe UI, sans-serif"
    fontSize: "clamp(1.5rem, 2.4vw, 2rem)"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Hanken Grotesk, Segoe UI, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 650
    lineHeight: 1.3
  body:
    fontFamily: "Hanken Grotesk, Segoe UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  input: "12px"
  card: "16px"
  scene: "28px"
  pill: "999px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
components:
  button-primary:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.surface}"
    rounded: "{rounded.pill}"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    height: "44px"
---

## Overview

GringoTell's own identity is the logo, a white G in a cyan-to-blue speech balloon, and the 30-day route that leaves it. The same route is the hero drawing, the arrival list, the booking steps, the checkout progress, and the confirmation. LineaPrompt is the visual reference for marketing pages, less so for booking and checkout, and least for the specialist and admin areas. Pinned references live in `Referencia]/PIN.md`. Do not copy another product's identity.

## Colors

Petrol blue is for actions and current selection. The route blues come from the logo gradient and are graphic only, never small text. Green means done, never an action. Warning and danger always come with text.

## Typography

Hanken Grotesk carries everything. Headings use a real H1 to H3 scale and balanced wrapping. Reading pages stay near 72 characters.

## Layout

The container is 1160px. The header is a floating pill; on phones it keeps the logo, one action, and the menu. Checkout has a sticky summary on desktop and a fixed total bar on phones. No page scrolls sideways at 360 or 390px; the phone day strip scrolls inside its own row.

## Logo

`LogoGringoTell` is an inline SVG with the original shape and gradient. Minimum 24px, with one eighth of its size kept clear around it. Do not recolor, distort, spin, or add a heavy shadow, and never use it as proof of a real specialist. The browser icon is the balloon alone.

## Route

`RouteMotif` shows done, current, next, and waiting. Every state has a mark and a word, so color is never the only signal. It lies horizontally for steps and vertically in the booking summary on wider screens. A route needs at least two milestones.

## Motion

- Small feedback takes 180ms. The logo tail swings once on hover or keyboard focus.
- `PageTransition` appears only after 400ms of real waiting between areas, never blocks a click, and leaves when the page arrives. It never runs inside the specialist or admin areas.
- `LoadingRoute` also waits 400ms, and offers a retry after 15 seconds.
- `SuccessRoute` plays once in 1.2 seconds, moves focus to the title, and then stays still. Reopening the page does not replay it.
- The time grid, checkout values, forms, and admin tables do not move.
- Reduced motion removes the overlay, the pulses, the drawing, and video autoplay.

## Media

Scenes are illustrative and labeled so in the footer. Video is muted, has a poster and a pause control, and stops outside the screen. A named specialist only gets a real, authorized photo; until then, initials.

## Components

Controls are pills, inputs use 12px corners, cards 16px, scenes 28px. Touch targets are at least 44px and focus is a 2px petrol ring. `InterruptedRoute` covers errors, empty results, and 404 with a plain explanation and one clear action. A failed request is never shown as an empty schedule.

Booking times use America/Sao_Paulo. Currency and dates follow the active language.

## Do's and Don'ts

Use real catalog prices, named specialists, and published cancellation rules. Label demo profiles and demo checkouts. Do not invent reviews, metrics, or availability. Do not preselect a booking time. Do not offer to pay again before rereading the payment status.
