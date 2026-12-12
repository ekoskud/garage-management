# Garasi

Personal garage expense tracker: a React app plus a small Node.js server that stores
vehicles and expenses in a local SQLite database (`node:sqlite`, Node.js 22.13+).
The app is protected by a 6-digit PIN. For the Windows desktop setup see
[README-WINDOWS.md](README-WINDOWS.md).

## Run locally

```sh
npm ci
npm run build:local
npm start            # http://localhost:4321 (opens a browser)
```

## Run with Docker

```sh
docker build -t garasi .
docker run -d --name garasi --init \
  -p 127.0.0.1:4321:4321 \
  -v garasi-data:/data \
  garasi
```

The database lives in the `/data` volume (`/data/garage.db`). Use `--init` (or
`init: true` in Compose) so the server stops promptly on `docker stop`.

## Environment variables

| Variable      | Default                         | Description                                                        |
|---------------|---------------------------------|--------------------------------------------------------------------|
| `GARAGE_HOST` | `127.0.0.1` (`0.0.0.0` in Docker) | Address to listen on.                                            |
| `GARAGE_PORT` | `4321`                          | Port to listen on (the next free port is tried if it is taken).    |
| `GARAGE_DB`   | `data/garage.db` (`/data/garage.db` in Docker) | SQLite database file.                               |
| `HUB_URL`     | unset                           | If set, shows a "Dashboard" link to this URL in the sidebar and on the PIN screen. |

## Running behind a path prefix

The build uses relative asset and API URLs, so the same build works at `/` and under a
prefix such as `/garasi/`. The reverse proxy must strip the prefix and the app must be
opened with a trailing slash. Caddy example:

```caddy
redir /garasi /garasi/ 308
handle_path /garasi/* {
    reverse_proxy 127.0.0.1:4321
}
```

## Caveat: sessions are in memory

PIN sessions are kept in server memory only. Restarting the server (or the container)
signs everyone out, and the PIN has to be entered again.
