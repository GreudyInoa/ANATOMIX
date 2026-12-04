---
name: anatomix-frontend
description: Use when developing or reviewing ANATOMIX React and TypeScript interfaces, Tailwind CSS styling, responsive layouts, or accessibility.
---

# ANATOMIX frontend

- Prompt 076.7: el frontend actual tiene aceptación funcional y visual provisional para continuar los incrementos funcionales. La aprobación estética definitiva espera al rediseño integral posterior. No exigirla como condición para iniciar 077; sí corregir defectos reales de accesibilidad, navegación, responsive y requisitos obligatorios.

- Apply the owner's functional minimalism rule in `AGENTS.md` before adding UI or navigation: justify the concrete task and academic requirement, remove duplication, prefer the simpler solution, and reveal secondary content contextually. Preserve accessibility, security, brand identity, and required functionality. Teacher menu simplification is only a future proposal; do not implement it before requirements review and owner approval.

- Prompt 076.4 prevalece sobre 076.3: proteger el diseño de escritorio implementado antes de 076 (checkpoint f453cb3); usar Figma especialmente para móvil y adaptar tablet entre ambas referencias. No sustituir imágenes, fondos, layouts o componentes aprobados sin autorización expresa. Aislar cambios responsive y comprobar regresiones de escritorio. Mantener funciones y mejoras técnicas; la aceptación de cambios visuales importantes corresponde al propietario.

- Follow the repository's existing React, TypeScript, and Tailwind conventions; do not assume a scaffold or routing choice before inspecting the project.
- Read [requirements](../../../docs/REQUIREMENTS.md) and [architecture](../../../docs/ARCHITECTURE.md), backed by HU V11 pp. 1, 3–8, 15 and API V11 pp. 1–5. Use React Hook Form, shared components/router and DTO contracts; business rules and scores remain in Spring.
- Build interfaces from approved requirements and the original Figma frame for each device. Prompt 076.3 rejected the visual proposals of 076.2; do not use that gallery or its compositions as design reference. Use Figma MCP for context, assets and matching screenshots. Where no tablet frame exists, adapt fluidly between the mobile and desktop frames without inventing a new visual direction.
- Make mobile deliberately cleaner, more minimal and compact than desktop. Preserve all functions while reducing promotional copy, decoration, excessive glow, redundant containers and permanently visible secondary actions. Keep supporting content available on demand in menus, disclosures or dialogs.
- Before a major ANATOMIX composition change, compare the rendered screen with the relevant original Figma frame at its exact dimensions. Preserve newer approved functional and security rules when the historic visual conflicts, and document the adaptation. Do not infer owner approval from a clean build, absence of overflow or an earlier screenshot. Prioritize the current task and a clear primary action at 320, 360–430, tablet, 1280 and wide desktop widths.
- Use semantic HTML, keyboard access, visible focus, accessible names, and appropriate contrast. Keep anatomy content readable when the 3D view is unavailable.
- Verify 360/768/1280 px, including the complete teacher CRUD. Assess hierarchy, density, useful space, legibility, action priority and initially visible content; no horizontal scroll alone is insufficient. A Figma 390 px frame or desktop-only notice is insufficient. Mobile Lighthouse targets are >=80 in accessibility and best practices, measured on the real application.
- Notes allow free text with optional category/Sin categoría. Show Spanish backend errors next to fields, preserve entered values and announce action results. Protect route UX without treating it as authorization; consume only allowed internal return contexts once and clear them on logout.
- Delay initial loading indicators for quick route and data transitions; preserve 3D model progress, mutation feedback, and visible errors. Every successful voluntary logout ends at `/` regardless of role or active experience.
- Verify current library APIs with Context7. Check rendered desktop and mobile states with Playwright MCP when the interface exists.
- Keep unspecified flows undecided and consult DECISIONS before completing missing contracts. A prototype image, role variable or success screen does not demonstrate an implemented feature.
