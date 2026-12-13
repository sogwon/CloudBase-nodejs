# CloudBase Backend (Node.js)

A backend script that connects to Tencent CloudBase and lists MySQL tables.

## Requirements

- Node.js 12+
- CloudBase environment ID, Secret ID, and Secret Key

## Installation

```bash
npm install
```

## Environment Variables

Create a `.env` file in the project root and fill in the values below. (Run `cp .env.example .env`, then edit it.)

| Variable | Description |
|------|------|
| `CLOUDBASE_ENV_ID` | CloudBase environment ID |
| `CLOUDBASE_SECRET_ID` / `CLOUDBASE_SECRET_KEY` | Tencent Cloud API Secret (or `CLOUDBASE_SECRETID` / `CLOUDBASE_SECRETKEY`) |

## HTTP Server (Table List API)

You can run an HTTP server that connects directly to MySQL and **returns the table list as JSON**.

1. Set the MySQL connection details in `.env` (same as Method 2: `CONNECTION_URI`, or `DB_HOST`, `DB_USER`, `DB_PASSWORD`)
2. Start the server:

```bash
npm start
# or
npm run server
```

3. Send a request from a browser or curl:
   - `GET http://localhost:3000/api/tables` → MySQL table list (JSON)
   - `GET http://localhost:3000/health` → health check

The port can be changed with the `PORT` environment variable (default 3000).

## Printing the MySQL Table List (CLI)

### Method 1: CloudBase Node SDK (Data Model)

If a **云数据库(MySQL型)** (Cloud Database, MySQL type) is attached to the environment and the data model SDK can run SQL:

```bash
npm run list-tables
```

It connects to CloudBase and prints the tables of the current database using `information_schema`.

### Method 2: Direct Connection with mysql2

If you know the CloudBase MySQL **internal network connection address**:

1. Set one of the following in `.env`  
   - `CONNECTION_URI=mysql://root:PASSWORD@INTERNAL_ADDRESS:3306/tcb`  
   - or `DB_HOST`, `DB_USER`, `DB_PASSWORD` (optional: `DB_PORT`, `DB_NAME`)
2. Run:

```bash
npm run list-tables:mysql
```

## References

- [Introduction to the CloudBase Node SDK](https://docs.cloudbase.net/en/api-reference/server/node-sdk/introduction)
- [Accessing 云数据库(MySQL型) - $runSQL / $runSQLRaw](https://docs.cloudbase.net/en/database/access/tdsql)
- [Calling MySQL from a Cloud Function](https://docs.cloudbase.net/en/cloud-function/resource-integration/mysql)
