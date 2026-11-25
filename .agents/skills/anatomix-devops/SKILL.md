---
name: anatomix-devops
description: Use when preparing or reviewing ANATOMIX Docker Compose, Git and GitHub workflows, environment variables, or development automation.
---

# ANATOMIX DevOps

- Read [project status](../../../docs/PROJECT_STATUS.md) and [architecture](../../../docs/ARCHITECTURE.md), backed by official PDF pp. 5, 7–8, 13, 17. Inspect current scripts and Git first; the phase 0 directories are placeholders, not runnable projects.
- Keep Docker Compose services and environment variables aligned with the implemented application. Use sample values and documented names; never store credentials or tokens.
- Do not invent environment variable names as approved contracts. Add .env.example when names are defined. Future U3 uses dev/test/prod, justified HikariCP parameters, prod ddl-auto validate and authenticated/indexed Mongo with encrypted prod connections.
- Prefer the Maven Wrapper and repository package scripts when present. Keep automation reproducible and verify commands before reporting success.
- Treat commits, pushes, deployments, and remote configuration changes as separate actions governed by the user's instructions.
- Preserve real Conventional Commit history over the required weeks and future release tags v0.1/v0.2/v1.0; never backdate evidence. Respect explicit bans on commits, startup or Docker execution in the current task.
- Use Git status to identify unrelated work before modifying files, and report any environment limitation that prevents a check.
