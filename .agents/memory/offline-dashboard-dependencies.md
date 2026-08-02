---
name: Offline dashboard dependencies
description: Dependency security and compatibility rules for the offline dashboard workspace
---

Use targeted pnpm overrides for vulnerable transitive packages rather than broad automatic rewrites. The Expo SDK, Next.js, and Cloudflare Worker toolchains must each be rebuilt after dependency remediation.

**Why:** The workspace combines three ecosystems with different compatibility constraints; security upgrades can otherwise break native bundling or Worker deployment.

**How to apply:** Prefer upgrading direct parents first, then constrain only the affected transitive package. Treat a clean audit as incomplete until root type checking, Android Expo export, web build, and Wrangler dry-run all pass.