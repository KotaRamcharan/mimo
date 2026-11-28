# Initial import setup

The Make development script follows the repository's default frontend-only
development command and serves Vite on the port assigned by Make.

Live authentication, messaging, and uploads are not verified. The frontend
proxies `/api` to localhost:5000 during development, and expects Socket.IO
there too. These features require a separately running backend and valid
`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` configuration. Secure input
for these names was requested earlier and has not been confirmed.

Bootstrap success confirms the UI server responds, not that database-backed
features or external services are configured.
