---
name: Offline dashboard security
description: Security boundary for the offline dashboard's authenticated WebSocket sync service
---

The sync Worker must require an HS256 JWT in the WebSocket `Authorization` header, validate expiry and required `userId`/`orgId` claims, and construct the Durable Object path from the verified organization plus a validated client room id.

**Why:** A client-controlled room path without authentication allows guessed rooms to be read and written by unauthorized users.

**How to apply:** Keep JWT signing secrets in runtime secrets, never accept URL query tokens as a fallback, and add issuer/audience checks when the identity provider supplies them.