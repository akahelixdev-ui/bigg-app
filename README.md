# BIGG Research Portal (`.app`)

Researcher workspace and proposal submission portal for the **Bangladesh Institute of Genetics and Genomics (BIGG)**.

## Routes

- `/` → redirects to `/portal`
- `/auth` → Researcher sign-in and account registration
- `/portal` → Researcher overview, applications, new proposal wizard (`/portal/new`), active projects, and notifications

## Environment Setup

```sh
cp .env.example .env
```

Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and `VITE_WEBSITE_URL` (pointing to the public BIGG website).

## Development

```sh
npm install
npm run dev
```

## Build & Test

```sh
npm test
npm run build
```
