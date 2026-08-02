# Offline Field Dashboard

## Project overview

This project contains a native Expo mobile dashboard, a TinyBase/WebSocket
sync Worker backed by a Cloudflare Durable Object, and the existing Next.js
web package. Mobile records persist to SQLite first, use a local mutation
queue, and replicate through an authenticated organization-scoped room.

## User preferences

- Prefer secure, explicit failure modes over silent fallbacks.
- Keep offline writes durable until the sync exchange confirms the exact
  mutation version.
- Never expose secrets in source code, logs, or client-visible URLs.