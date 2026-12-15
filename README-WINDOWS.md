# Garasi: personal garage app for Windows

A local web app for tracking your vehicles and their expenses. It runs on your own PC,
stores everything in a real **SQLite database** file, and loads its first records
from `server/seed.json` (empty in this repository, so you start with no vehicles).

Nothing is sent to the internet. It works offline after the first install.

## 1. One-time setup

1. Install **Node.js LTS** (version 22.13 or newer) from <https://nodejs.org>.
   Use the default options in the installer.
2. Unzip this project into a folder you'll keep, e.g. `C:\Garasi`.

## 2. Start the app

Double-click **`Start Garasi.bat`**.

- On the first run it installs dependencies (needs internet once, about a minute).
- It then builds the app, starts the server and opens **http://localhost:4321** in your browser.
- Keep the black console window open while you use the app. Close it to stop Garasi.

Optional: double-click **`Create Desktop Shortcut.bat`** to get a "Garasi" icon on your desktop.

## PIN lock

- **First start:** Garasi asks you to create a 6-digit PIN (no repeated digits like `111111` or sequences like `123456`).
- **Every start after that:** enter your PIN to unlock. Closing the browser tab or restarting Garasi locks it again.
- **Auto-lock:** after 15 minutes of inactivity by default. Change it on the **Settings** page.
- **Wrong PINs:** after 5 wrong attempts Garasi locks for 30 seconds, doubling each time (up to 15 minutes).
- **Settings page:** change your PIN, set auto-lock, sign out other browsers, or lock immediately
  (also the lock button in the sidebar).
- **Forgot your PIN?** Close the Garasi window, double-click **`Reset PIN.bat`** and type `YES`.
  Your vehicles and expenses are kept; the next start asks you to create a new PIN.

The PIN is stored only as a salted hash and the server refuses all data requests until you unlock.
It protects the app, not the file itself: anyone who can open `data\garage.db` on your PC can read it,
so keep your Windows account password-protected too.

## Where is my data?

| What | Location |
| --- | --- |
| Database | `data\garage.db` (created on first start, seeded from `server\seed.json`) |
| Initial records | `server\seed.json` (used once, on the very first start; empty by default) |

Backups:

- **Download backup** on the Settings page saves all vehicles and expenses to one JSON file (without your PIN).
- **Restore from backup** on the same page replaces everything with the contents of such a file.
  Your PIN stays the same.
- Have a `.db` backup from an older version? Close Garasi, replace `data\garage.db` with it
  (delete `garage.db-wal` and `garage.db-shm` if they are there), and start again.
- **Export PDF** downloads a printable report of every vehicle and expense.
- To move Garasi to another PC, copy the whole folder (or just `data\garage.db`) across.

The database file can also be opened with any SQLite tool (e.g. *DB Browser for SQLite*).
Tables: `vehicles`, `expenses` (expenses are deleted with their vehicle).

## Options

Set these as environment variables before starting, if needed:

- `GARAGE_PORT`: port to use (default `4321`; if it's taken, the next free port is used)
- `GARAGE_DB`: full path to a different database file
- `GARAGE_HOST`: set to `0.0.0.0` to use Garasi from other devices on your home network

## Commands (for developers)

```
npm install
npm run app          # build + start + open browser
npm run build:local  # build only
npm start            # start the server on an existing build
```
