# AGENTS.md

## Cursor Cloud specific instructions

This is a small Node.js backend (npm, `package-lock.json`). It exposes an HTTP API that
connects to MySQL and returns the table list, plus two CLI scripts. Standard commands
are in `package.json` `scripts` and `README.md`; only non-obvious notes are captured here.

- **No lint / test / build tooling** is configured in this repo. There is nothing to lint,
  no automated test suite, and no build step — the app runs directly with `node`.

- **Running the HTTP server:** `npm start` (or `npm run server`) starts `server.js` on
  `PORT` (default 3000, bound to `127.0.0.1`). Endpoints: `GET /`, `GET /health`
  (both work without a database), and `GET /api/tables` (requires a working MySQL
  connection).

- **Configuration is via a `.env` file** in the repo root (git-ignored, loaded by
  `dotenv`). `/api/tables` and `npm run list-tables:mysql` need either `CONNECTION_URI`
  or `DB_HOST` + `DB_USER` + `DB_PASSWORD` (optional `DB_PORT`, `DB_NAME`, default DB
  name is `tcb`). Copy `.env.example` to `.env` and fill it in.

- **Local database for end-to-end testing:** the intended production DB is Tencent
  CloudBase MySQL, but any MySQL/MariaDB works for local dev. In the cloud VM, MariaDB
  is not managed by systemd — start it manually (e.g. `sudo mysqld_safe &`) and confirm
  with `sudo mysqladmin ping`. A DB named `tcb` with user `appuser`/`apppass` on
  `127.0.0.1:3306` pairs with the `.env` used during setup.

- **`npm run list-tables` (CloudBase Node SDK) needs real Tencent CloudBase credentials**
  (`CLOUDBASE_ENV_ID`, `CLOUDBASE_SECRET_ID`/`SECRETID`, `CLOUDBASE_SECRET_KEY`/`SECRETKEY`)
  and a CloudBase environment with `云数据库(MySQL型)` attached. Without those it exits with
  a clear error — this is expected and cannot be exercised locally. Use
  `npm run list-tables:mysql` for local MySQL instead.
