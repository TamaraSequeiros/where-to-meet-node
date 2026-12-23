# Node repository

This repository contains the backend for Where to Meet.

## Scope

- This is a separate Git repository from `../ios`.
- Do not modify the iOS app unless explicitly requested or required for the task.

## Development

- Keep the backend simple and focused.
- Prefer readable code over comments and abstractions.
- Keep comments minimal; explain why, not what.
- Avoid unrelated refactors.
- External APIs should be isolated and appropriately mocked in tests.
- Prefer meaningful behavioral and integration tests over implementation-detail tests.

## Conventions

- Express 4 with CommonJS. Express 4 does not forward rejected promises, so catch async route errors or pass them to `next`.
- Google calls go through `http_util.call`, which returns `{ hasError }` instead of throwing. Callers must check it.
- Error responses are `{ error: message }`: 400 for bad input, 422 for failed geocoding, 502 for failed venue searches in `/where`.
- Check a library's current docs before a major upgrade or when using an unfamiliar API.
