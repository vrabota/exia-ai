# Design System Specification: Editorial Intelligence

## 1. Creative North Star: "The Digital Atrium"
This design system moves away from the cluttered, "dashboard-heavy" aesthetics of traditional SaaS. Instead, it adopts the **Digital Atrium** philosophy: an expansive, airy, and structured environment where data feels like curated art rather than a technical burden.

We achieve this through **Atmospheric Depth** (using tonal shifts instead of lines) and **Intentional Asymmetry**. The goal is to convey "Authority through Restraint." We do not use loud shadows or thick borders to demand attention; we use precise typography and sophisticated glass layering to guide the user’s eye.

---

## 2. Color Architecture & Surface Philosophy
The palette is rooted in deep botanical charcoals and muted sages, creating a "dark mode" that feels organic rather than synthetic.

### Core Tokens
| Token | Hex Value | Role |
| :--- | :--- | :--- |
| `background` | `#131316` | The base canvas. Deep, near-black neutral. |
| `primary` | `#b7cbc2` | Soft sage. Used for high-emphasis highlights. |
| `primary-container`| `#1a2b25` | The "Signature Forest." Use for deep sections/hero areas. |
| `surface-container`| `#1f1f22` | Standard card/section background. |
| `tertiary` | `#afc6ff` | Tactical blue. Used for data and tech-centric accents. |
| `accent-social-ig` | `#FF0077` | Brand fidelity for Instagram integration. |
| `accent-social-wa` | `#1F68DB` | Brand fidelity for WhatsApp/Messaging logic. |

### The "No-Line" Rule
**Explicit Instruction:** Prohibit the use of 1px solid borders for sectioning.
Structure is defined through **Tonal Stepping**. A section sitting on `background` (#131316) should transition to `surface-container-low` (#1b1b1e) to create a boundary. Contrast must be felt, not seen as a stroke.

### The Glass & Gradient Rule
To achieve a premium "Signature" feel, floating modals and navigation elements must use:
- **Background:** `surface-variant` (#353438) at 60% opacity.
- **Effect:** `backdrop-blur` (12px to 20px).
- **Gradient:** Linear gradients should only exist between `primary` and `primary-container` to suggest light hitting a physical surface.

---

## 3. Typography: Editorial Authority
We utilize **Inter** not as a standard font, but as a structural tool. By utilizing extreme scale differences between `display` and `label`, we create a high-fashion editorial rhythm.

| Level | Size / Weight | Intent |
| :--- | :--- | :--- |
| **Display-LG** | 3.5rem / 600 | Hero statements. Negative letter-spacing (-0.02em). |
| **Headline-MD** | 1.75rem / 500 | Section headers. Clean, authoritative. |
| **Title-SM** | 1rem / 600 | Component headings. Bold and immediate. |
| **Body-MD** | 0.875rem / 400 | Primary reading rhythm. Increased line-height (1.6). |
| **Label-SM** | 0.6875rem / 700 | Metadata. Always Uppercase with 0.05em tracking. |

---

## 4. Elevation & Depth: Layering Principle
Depth is a psychological cue for importance. This system replaces traditional "shadow-heavy" Material Design with **Tonal Layering**.

* **Lowest Layer:** `surface-container-lowest` (#0e0e11) — Used for the main background or "sunken" areas.
* **Base Layer:** `surface` (#131316).
* **Object Layer:** `surface-container` (#1f1f22) — Standard interactive objects.
* **Floating Layer:** `surface-bright` (#39393c) — Popovers and active glass cards.

**The "Ghost Border" Fallback:** If accessibility requires a container edge, use `outline-variant` (#424845) at **15% opacity**. This creates a "whisper" of an edge that disappears into the background.

---

## 5. Signature Components

### Glass-Style Cards
Cards should never have a solid background. They are "lenses" into the background.
* **Style:** `surface-container` @ 70% + 16px backdrop-blur.
* **Corner Radius:** `md` (0.75rem / 12px).
* **Shadow:** Ambient shadow only (Color: `background`, Blur: 40px, Opacity: 8%).

### Buttons (High-End Logic)
* **Primary:** Solid `primary` (#b7cbc2) with `on-primary` (#23342e) text. No shadow.
* **Secondary:** Ghost style. Transparent background with a `primary` Ghost Border (20% opacity).
* **Tertiary:** Text-only with `Label-SM` styling. Used for "Cancel" or "Dismiss."

### Revenue Intelligence Chips
Specific to the brand's data-driven nature:
* **Instagram/WhatsApp Status:** Use a 4px circular "pip" of the social color next to `Label-MD` text. Do not color the whole chip.
* **Revenue Growth:** Use `success` (#b7cbc2) with a 10% opacity background tint.

### Data Inputs
* **Style:** Underline-only or Tonal-fill. Forbid the "box" look.
* **Active State:** The label should shift to `primary` color, and the underline should expand from the center.

---

## 6. Do’s and Don’ts

### Do
* **Do** use whitespace as a separator. If you think you need a line, add 16px of padding instead.
* **Do** use `primary-fixed-dim` for secondary text to maintain the "forest" tonality.
* **Do** align text-heavy content to a strict grid while allowing images and data-viz to "break" the container margins for an asymmetric feel.

### Don’t
* **Don't** use pure white (#FFFFFF). It creates "retina fatigue." Use `on-surface` (#e4e1e6) for high-contrast text.
* **Don't** use standard "Drop Shadows" (Offset-Y: 4px, Blur: 4px). They feel dated. Use large, diffused, centered glows.
* **Don't** use 100% opaque social brand colors for large surfaces. Use them as accents or "light-leaks" in gradients.