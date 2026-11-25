---
name: anatomix-frontend
description: Use when developing or reviewing ANATOMIX React and TypeScript interfaces, Tailwind CSS styling, responsive layouts, or accessibility.
---

# ANATOMIX frontend

- Follow the repository's existing React, TypeScript, and Tailwind conventions; do not assume a scaffold or routing choice before inspecting the project.
- Read [requirements](../../../docs/REQUIREMENTS.md) and [architecture](../../../docs/ARCHITECTURE.md), backed by HU V11 pp. 1, 3–8, 15 and API V11 pp. 1–5. Use React Hook Form, shared components/router and DTO contracts; business rules and scores remain in Spring.
- Build interfaces from approved requirements and the relevant Figma frame. Use the Figma MCP skill for design context and assets; adapt desktop layouts for smaller screens without inventing product behavior.
- Use semantic HTML, keyboard access, visible focus, accessible names, and appropriate contrast. Keep anatomy content readable when the 3D view is unavailable.
- Verify 360/768/1280 px without horizontal scroll, including the complete teacher CRUD. A Figma 390 px frame or desktop-only notice is insufficient. Mobile Lighthouse targets are >=80 in accessibility and best practices, measured on the real application.
- Notes allow free text with optional category/Sin categoría. Show Spanish backend errors next to fields, preserve entered values and announce action results. Protect route UX without treating it as authorization; consume only allowed internal return contexts once and clear them on logout.
- Verify current library APIs with Context7. Check rendered desktop and mobile states with Playwright MCP when the interface exists.
- Keep unspecified flows undecided and consult DECISIONS before completing missing contracts. A prototype image, role variable or success screen does not demonstrate an implemented feature.
