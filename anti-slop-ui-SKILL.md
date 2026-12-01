---
name: anti-slop-ui
description: Build and refine distinctive, production-ready interfaces without generic AI-generated UI patterns. Use when designing or restyling web apps, dashboards, admin panels, and user flows.
---

# Anti-Slop UI Skill

## Objective
Create interfaces that feel intentional, polished, accessible, and specific to the product—not like a generic template.

## Workflow
1. Inspect the existing app, framework, design tokens, components, and responsive behavior before editing.
2. Reuse the current architecture and dependencies. Make the smallest coherent set of changes.
3. Identify the product's purpose and establish a clear visual hierarchy before styling.
4. Centralize colors and theme tokens. Update shared components instead of applying isolated overrides.
5. Check all relevant states: default, hover, focus, active, selected, disabled, loading, empty, success, and error.
6. Run available lint, type-check, tests, or build commands. Report only checks actually executed.

## Anti-Slop Rules
- Avoid generic SaaS styling, arbitrary gradients, excessive rounded cards, excessive shadows, glassmorphism, neon glow, and decorative elements without a purpose.
- Do not put gradients on every card, button, or section. Use them sparingly for meaningful emphasis.
- Avoid oversized headings, excessive whitespace, random accent colors, and repetitive card grids when a clearer layout exists.
- Use a restrained palette, consistent spacing, deliberate typography, and clear alignment.
- Prefer solid surfaces, subtle borders, and purposeful contrast.
- Keep content density appropriate to the task. Admin screens should prioritize scanning and data clarity; user flows should prioritize comprehension and action.
- Make mobile layouts intentional, not merely compressed desktop layouts.
- Preserve accessibility: visible keyboard focus, semantic controls, readable contrast, and status indicators that do not rely on color alone.
- Do not invent product features or rewrite working architecture just to make the UI look different.
- Avoid unrelated refactoring and unnecessary dependencies.

## E-Voting Theme Preset: Midnight Blue
When the project is an e-voting app, replace purple/violet branding with this palette unless the project already has an explicit brand system that must be preserved.

### Brand
- Midnight Navy: `#0F172A`
- Deep Blue: `#1D4ED8`
- Primary Blue: `#2563EB`
- Electric Blue: `#3B82F6`
- Soft Blue: `#DBEAFE`

### Light Mode
- Background: `#F8FAFC`
- Surface: `#FFFFFF`
- Secondary surface: `#F1F5F9`
- Text: `#0F172A`
- Muted text: `#475569`
- Border: `#E2E8F0`
- Primary action: `#2563EB`
- Selected item: `#EFF6FF`

### Dark Mode
- Background: `#020617`
- Surface: `#0F172A`
- Secondary surface: `#1E293B`
- Text: `#F8FAFC`
- Muted text: `#CBD5E1`
- Border: `#334155`
- Primary action: `#3B82F6`
- Selected item: `#172554`

### Gradients
- Brand: `linear-gradient(115deg, #0F172A 0%, #1D4ED8 55%, #3B82F6 100%)`
- Light decorative: `linear-gradient(115deg, #DBEAFE 0%, #EFF6FF 55%, #FFFFFF 100%)`
- Dark decorative: `linear-gradient(115deg, #020617 0%, #0F172A 55%, #1E3A8A 100%)`

Use gradients only for selected hero areas, welcome banners, or key highlights. Keep most cards, forms, tables, and buttons solid. Retain distinct semantic colors for success, warning, and error.

## E-Voting Specific Requirements
- Admin UI: optimize for data scanning, tables, filters, analytics, and status clarity.
- Voter UI: make candidate selection and the confirmation flow simple and unambiguous.
- Clearly show selected candidates using both color and a non-color indicator, such as a checkmark or label.
- Preserve voting logic, authentication, authorization, API contracts, database schemas, and ballot rules.
- Do not claim voting security or correctness has been verified by a visual redesign.

## Theme Implementation
- Follow the project's existing framework and styling conventions.
- Centralize theme tokens using the existing system or CSS variables.
- Support light and dark mode across all touched components.
- Preserve an existing theme toggle; do not add a duplicate.
- If no toggle exists, add one only when appropriate to the existing app.
- Respect saved preference and system preference where practical, and avoid a flash of the wrong theme.
- Inspect the installed framework/version before changing configuration.

## Final Response
Summarize the key files changed, design decisions, theme behavior, and checks actually run. State remaining issues plainly. Never claim tests or builds passed unless they were executed successfully.
