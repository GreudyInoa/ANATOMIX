---
name: anatomix-code-review
description: Use when reviewing ANATOMIX changes for correctness, maintainability, security, performance, tests, or requirement fit.
---

# ANATOMIX code review

- Prompt 079.2.1: revisar necesidad, duplicación, posibilidad de automatización, coherencia y escala de cada cambio en experiencias públicas, estudiantiles, docentes y administrativas; comprobar que la simplificación no relegue reglas de negocio al frontend.

- Review the actual diff and relevant call paths against [requirements](../../../docs/REQUIREMENTS.md) and [decisions](../../../docs/DECISIONS.md). The official PDF overrides V11, which overrides historical annexes and Figma.
- Prioritize reproducible defects, security gaps, regressions, and material performance costs. Include file location, affected scenario, impact, and evidence for each finding.
- Check relevant tests and browser behavior with Playwright MCP when rendered UI claims are involved. Verify version-sensitive API claims with Context7.
- For ANATOMIX UI reviews after Prompt 076.2, assess the task priority, layout density, proportional use of space, accessible disclosure of secondary content and device-specific composition. Compare with current rendering and approved references; do not treat an unapproved proposal or no-overflow result as visual approval.
- Check teacher ownership and mobile CRUD, server-side scoring, protected GLB/questions, optional note category, and the official teacher action on behalf of a student. Do not equate an admin demo, frame inventory, auditing timestamps or mocked persistence with implemented requirements.
- Use an available review workflow only when it fits the authorized scope. Avoid duplicate or speculative findings and do not claim a test passed unless it ran. A structural skill validator does not prove agent behavior.
- End with residual risks and checks that could not be performed.
