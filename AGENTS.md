<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Project rules: NawyOrders PWA (customer storefront)

These rules apply to every change in this repository. When a rule conflicts with a request, stop and ask before proceeding.

## Scope

- This repo is the customer storefront only. Do not call admin, staff, platform, or restaurant-dashboard endpoints from this app. That includes any path under `/api/v1/admin`, `/api/v1/staff`, and any write action on menu, categories, branches, coupons, offers, or orders such as `accept`, `reject`, `confirm-payment`, and `reject-proof`.
- Use only customer and public storefront routes.
- The API contract source of truth is the Tenant API Swagger and the frontend integration guide. Do not invent endpoints, request fields, response fields, or error codes. If an endpoint you need is not in the Swagger, stop and ask.

## Tenant and base URL

- The API host is derived at runtime from the request host through `getRuntimeTenantApiBaseUrl` in `src/lib/runtime-tenant.ts`. Never hardcode a tenant slug or a default tenant host.
- Never use `X-Tenant-Id` to select a tenant. It is only a consistency check.
- Never send a token issued for one tenant to another tenant's host.
- Keep the existing tenant resolution tests passing.

## Authentication and secrets

- Customer login is OTP only: `POST /api/v1/auth/otp/request` and `POST /api/v1/auth/otp/verify`. Do not add password login for customers.
- Access tokens stay in memory or in the existing session layer. Refresh tokens stay in the httpOnly cookie managed by the BFF routes under `src/app/api/auth/*`.
- Never store tokens in `localStorage`, `sessionStorage`, or IndexedDB.
- Never log OTP codes, phone numbers, tokens, email addresses, street addresses, or chat message content, in code, tests, or console output.
- Refresh rotates both tokens. Always replace both stored tokens with the values returned.
- Do not change the private-path rules in `public/sw.js` to cache anything authenticated.
- Never commit `.env` files or secrets.

## Chatbot

- The AI runs on the server. The client only sends the user's message and renders the response. Do not build prompts, system messages, or tool calls in the client.
- Endpoints: `POST /api/v1/chatbot/chat` with body `{ "message": string }`, and `GET /api/v1/chatbot` for history.
- A chat response contains `conversationId`, `messageId`, `reply`, `toolsUsed`, and `createdAt`.
- Render `reply` as plain text. Never use `dangerouslySetInnerHTML`. Never render the reply as HTML or as Markdown that allows raw HTML. Treat the reply as untrusted content.
- Do not automatically retry `POST /api/v1/chatbot/chat`. A retry can duplicate a message. Retry only when the user asks.
- Map chat failures by HTTP status (`409`, `422`, `502`, `503`, `504`) and by error code, with Arabic messages. Never show raw server text.
- Do not treat a reply as confirmed data. Do not show a price, order status, availability, or order confirmation as fact unless it comes from a dedicated API response that the UI displays.
- Any action that changes state (placing an order, redeeming a reward, changing an address, uploading payment proof) must be triggered by an explicit user action in the UI. Never trigger such an action by parsing the chatbot reply.
- Do not cache chatbot responses or history in the service worker, `localStorage`, or any persistent store.

## Errors and validation

- Match behavior on error codes from the envelope's `errors` dictionary, such as `Customer.InvalidOtpCode`. Do not parse English messages.
- For `422`, show field errors from the envelope. Keep a generic Arabic fallback for unknown codes.
- Do not automatically retry `4xx` responses. For `429`, honor `Retry-After` when present.
- For `5xx`, show a generic retry message. Never show exception details.

## UI and language

- Arabic is the primary language and the layout is RTL.
- Use the existing i18n helpers in `src/lib/i18n.ts`. Every new user-facing string needs an Arabic entry and must pass `i18n-coverage.test.ts`.
- Do not add hardcoded colours. Follow `no-hardcoded-colours.test.ts` and the existing design tokens.

## Code changes

- Use the existing API client in `src/lib/api.ts` and its `AppError` envelope handling. Do not add a second fetch wrapper.
- Follow the existing hooks and providers pattern.
- Do not edit existing tests to make them pass. If a test fails because of a real behavior change, explain it in your summary.
- Do not add dependencies without asking.
- Do not edit `tenants/*` data to change API behavior.

## Before finishing

- Run `npm test` and `npm run build`. If you cannot run one, say which one and why.
- Summarize the changed files, the tests you ran, and any assumption you could not verify.