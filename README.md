# Garasi

[![CI](https://github.com/ekoskud/garage-management/actions/workflows/ci.yml/badge.svg)](https://github.com/ekoskud/garage-management/actions/workflows/ci.yml)

Personal garage expense tracker: a React app plus a small Node.js server that stores vehicles and expenses in a local SQLite database (`node:sqlite`). The app is protected by a 6-digit PIN. Part of the Ledger Suite, together with Balance Sheet and Kartu Kredit Tracker.

## Features

- Vehicles (cars and motorcycles, with plate, year, powertrain and an optional purchase price) and their expenses (service, fuel, charging, tax, accessories and more, with odometer)
- Overview with totals, a monthly chart and spending per vehicle; a transactions page across all vehicles
- Search, filters by vehicle, category and year, sorting, pagination and CSV export
- PDF report of every vehicle and expense, and a one-click download of the whole database
- PIN lock with an escalating lockout after wrong PINs, auto-lock after inactivity and "sign out other browsers"
- English and Indonesian interface, light / dark / system theme
- Hide amounts: one tap on the eye button masks every amount on screen
- No third-party requests: self-hosted fonts, no analytics

## Quick start

Requires **Node.js 22.13 or newer**. The app listens on http://localhost:4321 (the next free port is used if it is taken); open it and create a PIN.

### Local (Node.js)

```sh
npm ci
npm run build:local
npm start            # opens a browser
```

The database is created at `data/garage.db`, with its first records loaded once from `server/seed.json` (empty in this repository). To use a settings file: `cp .env.example .env`, edit it, then `node --env-file=.env --no-warnings server/server.mjs`.

### Windows

Install Node.js LTS, then double-click **`Start Garasi.bat`**: the first run installs dependencies and builds the app, then it starts the server and opens your browser. **`Create Desktop Shortcut.bat`** adds a desktop icon, and **`Reset PIN.bat`** removes a forgotten PIN (your data is kept). See [README-WINDOWS.md](README-WINDOWS.md) for the full desktop guide.

### Docker

```sh
docker build -t garasi .
docker run -d --name garasi --init \
  -p 127.0.0.1:4321:4321 \
  -v garasi-data:/data \
  garasi
```

The multi-stage image builds the app and runs only the Node server (no npm packages at runtime) as the unprivileged `node` user, with a health check on `/api/health`. The database lives in the `/data` volume (`/data/garage.db`). Use `--init` (or `init: true` in Compose) so the server stops promptly on `docker stop`.

## Configuration

Environment variables; all are optional. [`.env.example`](.env.example) lists them with their defaults.

| Variable | Default | Meaning |
| --- | --- | --- |
| `GARAGE_HOST` | `127.0.0.1` (`0.0.0.0` in Docker) | Address to listen on; `0.0.0.0` allows other devices on your network |
| `GARAGE_PORT` | `4321` | Port to listen on (the next free port is tried if it is taken); `--port <n>` on the command line overrides it |
| `GARAGE_DB` | `data/garage.db` (`/data/garage.db` in Docker) | SQLite database file |
| `HUB_URL` | (unset) | If set, shows a "Dashboard" link to this URL in the sidebar and on the PIN screen |

## Running behind a path prefix

The build uses relative asset and API URLs, so the same build works at `/` and under a prefix such as `/garasi/`. Put it behind an HTTPS reverse proxy (Caddy, nginx, Cloudflare Tunnel); the proxy must strip the prefix and the app must be opened with a trailing slash. Caddy example:

```caddy
redir /garasi /garasi/ 308
handle_path /garasi/* {
    reverse_proxy 127.0.0.1:4321
}
```

Set `HUB_URL=/` to link back to the page at the root.

PIN sessions are kept in server memory only: restarting the server (or the container) signs everyone out, and the PIN has to be entered again.

## Language

The interface is available in English (default) and Indonesian. The **EN / ID** button in the sidebar and on the PIN screen switches it. The choice is stored in the browser under the `suite-lang` key, shared by every Ledger Suite app on the same origin and synced across open tabs; it is never guessed from the browser language. The PDF report follows the interface language. Texts live in `src/i18n/en.ts` and `src/i18n/id.ts`; `tsc` fails if a key is missing in either language.

## Hide amounts

The **eye** button in the sidebar (top bar on phones), or the switch in Settings → Appearance, replaces every amount on screen with `••••••`. Percentages, counts, dates and odometer readings stay visible, and so does the amount field while you edit an expense or a vehicle. The PDF report, the CSV export and backups always contain the real amounts. The choice is stored in the browser under the `suite-hide` key, shared by every NyuciYuk Suite app on the same origin and synced across open tabs.

In code, components format money with `useMoney()` from `src/privacy.ts`; the plain formatters in `src/data.ts` never mask.

## Backup and restore

- **Backup:** Settings → **Download backup** saves every vehicle and expense to one JSON file (`garage-management-backup-YYYY-MM-DD.json`). It does not contain your PIN.
- **Restore:** Settings → **Restore from backup**, pick the file and confirm. It replaces all vehicles and expenses, on this or another Garasi server; your PIN and settings stay as they are. The whole file is checked first, so a damaged file changes nothing.
- **Reports:** **Export PDF** in Settings and the CSV export on the transactions table are for reading only and cannot be restored.
- **Database file (server side):** to restore a `.db` copy, including one downloaded from an older version, stop Garasi, replace `data/garage.db` with it (remove any `garage.db-wal` / `garage.db-shm` next to it), and start again. This also brings back the PIN stored in that copy. With Docker:

  ```sh
  docker stop garasi
  docker run --rm -v garasi-data:/data -v "$PWD":/backup alpine \
    sh -c 'rm -f /data/garage.db-wal /data/garage.db-shm && cp /backup/garage.db /data/garage.db && chown 1000:1000 /data/garage.db'
  docker start garasi
  ```

- **Forgot your PIN?** Stop Garasi and run `node server/reset-pin.mjs` (or `Reset PIN.bat`); vehicles and expenses are kept and the next start asks for a new PIN. With Docker: `docker stop garasi && docker run --rm -it -v garasi-data:/data garasi node server/reset-pin.mjs && docker start garasi`.

The database file can be opened with any SQLite tool (tables `vehicles` and `expenses`).

## Development

```sh
npm ci
npm run dev              # Vite dev server with the API as middleware
npm run typecheck        # tsc --noEmit
npm run build:local      # production build into dist/
npm test                 # smoke test of the built server (temporary database) and hide-amounts tests
```

`npm test` needs a build (`npm run build:local`) and checks `/api/health`, `/api/config`, `/api/version`, the path-prefix routing, the session guard, backup and restore, and the SPA fallback. It also renders the pages with amounts hidden and checks that none is left in the HTML.

[GitHub Actions](.github/workflows/ci.yml) runs on every push and pull request to `main`: typecheck, build and smoke test on the Node.js version in [`.nvmrc`](.nvmrc), and a Docker build for `linux/amd64` and `linux/arm64` (not pushed). [Dependabot](.github/dependabot.yml) proposes weekly npm, Docker and GitHub Actions updates.

Layout: `src/` is the React 19 + Tailwind CSS v4 app, `server/` the Node server (`server.mjs`), API (`api.mjs`), PIN auth (`auth.mjs`) and SQLite storage (`db.mjs`), `test/` the tests.

## License

No license has been chosen for this project yet. The bundled Geist fonts are under the SIL Open Font License ([public/fonts/OFL.txt](public/fonts/OFL.txt)).
