---
name: anatomix-3d
description: Use when developing or reviewing ANATOMIX Three.js and React Three Fiber anatomy scenes, GLB or GLTF assets, structure selection, or experimental WebXR.
---

# ANATOMIX 3D

- Follow [AGENTS.md](../../../AGENTS.md), [README.md](../../../README.md) and [LICENCIAS_Y_ATRIBUCIONES.md](../../../LICENCIAS_Y_ATRIBUCIONES.md), backed by HU V11 pp. 1, 4 and API V11 pp. 5–6. Start with the human eye; preserve the protected explorer and GLB access policy.
- Follow the active Eye V1 package in `assets/models/eye-v1/` and [LICENCIAS_Y_ATRIBUCIONES.md](../../../LICENCIAS_Y_ATRIBUCIONES.md). HRA v1.3 (`CC BY 4.0`) is the approved base; OrganUI/BodyParts3D (`CC BY-SA 2.1 Japan`) meshes are excluded. Preserve source hashes, attribution, editable `.blend` and `bpy` scripts when building. Never call hidden meshes a real anatomical cut.
- Design the future viewer around a per-organ manifest of mesh keys, original transforms, separation vectors, supported modes, camera and provenance. Keep eye-specific anatomy out of generic scene controls. Verify actual mesh keys and selection against the exported GLB.
- Keep scene rendering and selection state separate from educational content. Identify selectable structures from model metadata or an explicit mapping; do not guess anatomical labels.
- Validate the actual GLB, author/license and independent meshes. A Figma eye image does not establish a usable model. Selection from either mesh or list must show the correct structure, including the cornea. Distinguish structure-specific pathology from general eye conditions.
- Verify Three.js, React Three Fiber, loader, and WebXR APIs with Context7 before version-sensitive changes.
- Provide loading, error, and non-WebXR paths. Treat WebXR as experimental unless requirements and device testing establish support.
- Keep WebXR after the stable MVP and MediaPipe outside it. Provide a readable textual alternative; only offer separation/layers when the model supports them.
- In proposed mobile layouts, keep the real viewer prominent and the full structure list available through an accessible panel. Verify selection from both the model and textual list before accepting the layout; a static eye image in a wireframe is illustrative only.
- Use Playwright MCP for browser-visible selection and fallback checks when a scene exists; report any visual or device checks that could not run.
