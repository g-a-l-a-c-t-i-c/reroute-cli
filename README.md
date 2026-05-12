# reroute

**Run Claude Code at DeepSeek prices** — smart routing, no daily limits, 85% cheaper than Claude direct.

`reroute` is a tiny CLI that signs you in to the Galactic AI Gateway and configures Claude Code to send all requests through our smart-routing proxy. Same Claude Code experience, same models, much cheaper bill, no daily limits.

## Quick start

```bash
npx reroute login
```

That's it. The CLI opens a browser for GitHub OAuth, mints a personal API key, and writes it to `~/.claude/settings.json`. Restart Claude Code and you're done.

## Commands

| Command | Description |
|---|---|
| `npx reroute login` | Sign in via GitHub and configure Claude Code |
| `npx reroute logout` | Clear the API key from local Claude Code config |
| `npx reroute whoami` | Show the configured key prefix |
| `npx reroute --version` | Print version |
| `npx reroute --help` | Show help |

## How it works

1. `reroute login` opens `https://auth.g-a-l-a-c-t-i-c.com/auth/oauth/github` with a `cli_callback` pointing at an ephemeral local HTTP server (`127.0.0.1:<random-port>`).
2. You authorize with GitHub. The auth service redirects to the local callback with a one-time session token.
3. The CLI exchanges the session for a long-lived API key via `POST /auth/api-keys`.
4. The key is written to `~/.claude/settings.json` under `env.ANTHROPIC_API_KEY`, alongside `ANTHROPIC_BASE_URL=https://claude-proxy.g-a-l-a-c-t-i-c.com`.
5. Claude Code picks up the env on its next launch and routes through the proxy.

The full key is only ever written to `~/.claude/settings.json` — never logged, never sent anywhere else.

## Privacy / security

- Local callback server binds to `127.0.0.1:0` (random port, loopback only) and shuts down immediately after the OAuth callback hits.
- The session token from OAuth is short-lived and discarded after the API key is minted.
- API keys can be revoked at any time at https://auth.g-a-l-a-c-t-i-c.com/dashboard.

## Development

```bash
npm install
npm run build
npm test
```

Build output goes to `dist/index.js` with a `#!/usr/bin/env node` shebang. The bin entry is registered as `reroute` so `npx reroute <cmd>` works after install.

### Environment overrides

For development against staging:

```bash
REROUTE_AUTH_BASE=https://auth.staging.g-a-l-a-c-t-i-c.com \
REROUTE_PROXY_BASE=https://claude-proxy.staging.g-a-l-a-c-t-i-c.com \
node dist/index.js login
```

## Publishing status

**Not yet published to npm.** The platform-side OAuth `/auth/oauth/github?cli_callback=...` flow and `/auth/api-keys` endpoint need to be activated before this CLI is useful end-to-end. Once those are live, run `npm publish` to ship `reroute@0.1.0`.

Tracking issue: `g-a-l-a-c-t-i-c/platform` — CLI OAuth callback support.

## License

MIT © Andrejs Morozov
