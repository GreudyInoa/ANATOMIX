---
name: anatomix-testing
description: Use when planning, writing, running, or reviewing ANATOMIX JUnit, Mockito, Vitest, React Testing Library, or Playwright tests.
---

# ANATOMIX testing

- Derive cases from [requirements](../../../docs/REQUIREMENTS.md) and [testing strategy](../../../docs/TESTING_STRATEGY.md), backed by official PDF pp. 6, 11–15, 21. Distinguish planned cases from executed tests; no application suite exists in phase 0.
- Use JUnit and Mockito for Java unit and service behavior; use integration tests for HTTP, security, and persistence contracts that mocks cannot prove.
- Use Vitest and React Testing Library for component behavior and accessibility. Prefer user-visible outcomes to implementation details.
- Use Playwright MCP for exploratory browser checks and UI evidence. Use repository Playwright tests if a test runner is already configured; do not assume MCP checks create persistent tests.
- For visual acceptance, inspect actual tasks and interaction states at 320, 360–430, 768, 1280 and wide desktop widths. Record hierarchy, initially useful space, readability, focus and access to secondary functions; zero horizontal overflow alone does not establish design acceptance. Distinguish historical screenshots, current browser observations and unapproved wireframes.
- Cover the ten official U2 cases and eight U3 cases, including teacher actions on behalf of students, restoration, unauthorized IDs, optional note category, rollback and controlled Mongo failure. Verify responsive teacher CRUD at 360/768/1280 px.
- Individual thresholds are JaCoCo >=50% in Service and mobile Lighthouse >=80 in both accessibility and best practices. Testcontainers, Envers and real-time auditing are not individual minimums. Do not report coverage or UI checks from a Figma frame count.
- Validate actual GLB structure selection and fallback paths; emulation does not prove physical WebXR support. Document device tests that did not run.
- Verify testing APIs with Context7. Report commands, observed results, failures, and coverage limits accurately.
