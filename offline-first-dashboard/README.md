# Offline Field Dashboard

An Expo mobile dashboard that writes records to SQLite first, synchronizes them
through TinyBase and Cloudflare Durable Objects, and keeps mutations queued until
the completed sync exchange still contains the exact local mutation version.

## Configuration

The mobile app requires:

- `EXPO_PUBLIC_SYNC_SERVER` — the `wss://` Worker URL.
- `EXPO_PUBLIC_SYNC_TOKEN` — a short-lived JWT with `userId`, `orgId`, and `exp`.

The Worker requires the Cloudflare secret `JWT_SECRET`. Set it with:

```sh
cd apps/server
wrangler secret put JWT_SECRET
```

The Worker rejects missing, malformed, expired, wrong-algorithm, wrong-issuer,
wrong-audience, or invalid-signature tokens. Room paths are rewritten to
`<verified-org-id>:<client-room-id>` before Durable Object routing.

## Checks

```sh
pnpm install
pnpm exec tsc --noEmit
pnpm --filter @template/mobile run typecheck
pnpm --filter @template/mobile run build
pnpm --filter @template/server run typecheck
pnpm --filter @template/server run build
pnpm --filter @template/web run build
```