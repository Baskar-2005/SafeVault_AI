---
name: SafeVault AI
colors:
  surface: '#f8f9ff'
  surface-dim: '#d0dbed'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4ff'
  surface-container: '#e6eeff'
  surface-container-high: '#dee9fc'
  surface-container-highest: '#d9e3f6'
  on-surface: '#121c2a'
  on-surface-variant: '#454652'
  inverse-surface: '#27313f'
  inverse-on-surface: '#eaf1ff'
  outline: '#757684'
  outline-variant: '#c5c5d4'
  surface-tint: '#4355b9'
  primary: '#24389c'
  on-primary: '#ffffff'
  primary-container: '#3f51b5'
  on-primary-container: '#cacfff'
  inverse-primary: '#bac3ff'
  secondary: '#006c49'
  on-secondary: '#ffffff'
  secondary-container: '#6cf8bb'
  on-secondary-container: '#00714d'
  tertiary: '#603b00'
  on-tertiary: '#ffffff'
  tertiary-container: '#805000'
  on-tertiary-container: '#ffc988'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#dee0ff'
  primary-fixed-dim: '#bac3ff'
  on-primary-fixed: '#00105c'
  on-primary-fixed-variant: '#293ca0'
  secondary-fixed: '#6ffbbe'
  secondary-fixed-dim: '#4edea3'
  on-secondary-fixed: '#002113'
  on-secondary-fixed-variant: '#005236'
  tertiary-fixed: '#ffddb8'
  tertiary-fixed-dim: '#ffb95f'
  on-tertiary-fixed: '#2a1700'
  on-tertiary-fixed-variant: '#653e00'
  background: '#f8f9ff'
  on-background: '#121c2a'
  surface-variant: '#d9e3f6'
typography:
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 34px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  container-margin: 24px
  gutter: 16px
  stack-sm: 8px
  stack-md: 16px
  stack-lg: 32px
  safe-area-bottom: 34px
---

## Brand & Style
The design system is centered on the intersection of absolute security and effortless utility. It adopts a **Premium Minimalist** aesthetic, heavily influenced by modern desktop operating systems and high-fidelity mobile patterns. The goal is to evoke a sense of "digital sanctuary"—a place where sensitive information is protected by advanced AI but remains immediately accessible.

The style leverages heavy whitespace, refined typography, and subtle glassmorphism to create a layered, multi-dimensional interface. By blending the structural logic of Material 3 with the aesthetic polish of Apple-inspired hardware interfaces, the design system ensures that the user feels a sense of calm and institutional-grade reliability. Every interaction should feel intentional, frictionless, and secure.

## Colors
This design system utilizes a palette rooted in deep indigo to project authority and technological sophistication. 

- **Primary (Indigo):** Used for primary actions, branding elements, and secure states.
- **Success (Emerald):** Reserved strictly for "Verified" statuses, encryption confirmations, and successful document uploads.
- **Warning (Amber):** Used for document expiry alerts and subscription notifications.
- **Neutral/Surface:** A sophisticated range of off-whites (`#F9FAFB`) and deep charcoal grays (`#111827`) are used to create high-contrast text environments that minimize eye strain. 

The "on-surface" hierarchy uses varying opacities of the neutral color (100% for headings, 70% for body, 45% for hints) to maintain depth without adding unnecessary color complexity.

## Typography
**Inter** is the foundational typeface for the design system. Its high x-height and neutral character provide the clarity required for reading dense document metadata. 

Headlines utilize a tighter letter-spacing and heavier weights to command attention, while body text is set with generous line-height to ensure maximum legibility for long-form security instructions or document summaries. Small labels and "Verified" tags use a slightly increased letter spacing and medium weights to remain legible at small scales.

## Layout & Spacing
The layout follows a **fluid grid system** optimized for mobile-first interactions. On mobile devices, a 4-column grid is used with 24px side margins to provide "breathing room," emphasizing the premium nature of the app. 

The vertical rhythm is based on an 8px baseline grid. Components like document cards and input fields should utilize 16px (stack-md) internal padding. For high-density information views, such as document lists, the spacing may be compressed to 12px, but the 24px external container margin remains constant to ground the layout.

## Elevation & Depth
Depth is conveyed through a combination of **Tonal Layering** and **Ambient Shadows**.

1.  **Base Layer:** The background is a clean, off-white surface.
2.  **Surface Layer:** Primary content cards use a pure white background with a subtle 1px border (`#E5E7EB`) and a soft, highly diffused shadow (Y: 4, Blur: 20, Opacity: 4%).
3.  **Overlay Layer:** Modals and bottom sheets utilize **Glassmorphism**. A background blur of 20px combined with a 70% white opacity creates a frosted glass effect that keeps the user grounded in their current context while signaling a temporary state.
4.  **Interactive States:** On press, cards should slightly scale down (0.98x) and increase shadow density to simulate physical depression into the surface.

## Shapes
The shape language is defined by large, friendly radii that contrast with the "serious" nature of document security. Primary containers and cards utilize a **24px (rounded-xl)** corner radius. Smaller elements like buttons and input fields use a **12px (rounded-lg)** radius. This distinction helps users subconsciously categorize elements: large shapes for content areas, medium shapes for interactive controls.

## Components

### Buttons
- **Primary:** Solid indigo background, white text, 12px radius. High-emphasis for "Upload" or "Confirm."
- **Secondary:** Transparent with an indigo border and text. Used for "Cancel" or "Edit."
- **Ghost:** No border or background, indigo text. Used for low-priority navigation.

### Document Cards
- **Structure:** White background, 24px radius, soft shadow.
- **Content:** Large icon on the left (e.g., PDF or Image icon), document title in `body-lg`, and a "Verified" badge using the Emerald accent in the top right corner.

### Inputs
- Filled style with a very light gray background (`#F3F4F6`). 
- On focus, the border transitions to a 2px indigo stroke. 
- Error states use a soft red tint with a descriptive icon.

### Chips & Badges
- **Status Chips:** Small, 100px radius (pill), using low-opacity versions of the accent colors (e.g., Emerald at 10% opacity for the background with 100% opacity text).

### Verification Indicators
- A custom "Secure Scan" animation component that pulses with a light indigo gradient to indicate the AI is processing the document.