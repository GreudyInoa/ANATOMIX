---
name: anatomix-security
description: Use when implementing or reviewing ANATOMIX Spring Security authentication, authorization, roles, request validation, or web security controls.
---

# ANATOMIX security

- Read [architecture](../../../docs/ARCHITECTURE.md) and [decisions](../../../docs/DECISIONS.md), backed by API V11 pp. 1, 5–9 and BD V11 p. 1. JWT versus session/CSRF and controlled admin provisioning remain open; do not pick them as already approved.
- Enforce authorization at the server boundary and for resource ownership; UI visibility alone is insufficient. Validate inputs and use safe error responses.
- Only home/catalog are public. GLB, explorer content, questions and attempts require authentication; private courses require active enrollment or authorized ownership. Use 401 without authentication and 403 for insufficient role/ownership/enrollment. PUBLICADA does not mean anonymous access.
- Public registration cannot grant teacher/admin privileges. Teacher approval is controlled; a Figma admin demo button must never become a role-granting endpoint. Derive identity from authenticated state and validate one-use internal login returns.
- Configure Spring Security for the actual deployment model, including session or token handling, CSRF, CORS, and password storage where relevant.
- Verify version-specific Spring Security APIs with Context7 and official Spring documentation. Use `security-best-practices` only when an explicit, supported-language security review is requested; it does not cover Java and is not an automatic prerequisite for ordinary frontend work.
- Keep BCrypt, private teacher documents and controlled GLB delivery; never expose answer keys before submission. Resolve data retention and minimum school-user data before collecting real records.
- Never commit credentials, secrets, or real user data. Add tests for permissions and denial cases when security behavior is implemented.
