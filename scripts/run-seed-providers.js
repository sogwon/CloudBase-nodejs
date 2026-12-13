/**
 * sql/seed-providers.sql 실행 (auth_providers 시드)
 * 실행: node scripts/run-seed-providers.js
 * 지원 IdP 18개: google, play_games, apple, facebook, x, steam, wechat, qq, line, kakao, telegram, naver, vk, one_store, stove, galaxy_store, huawei, xiaomi
 */
const path = require("path");
const fs = require("fs");
require("dotenv").config({ path: path.resolve(__dirname, "..", ".env") });
const db = require("../lib/db");

const SEED_PATH = path.resolve(__dirname, "..", "sql", "seed-providers.sql");
const DEBUG_LOG_PATH = path.resolve(__dirname, "..", ".cursor", "debug.log");

function debugLog(obj) {
  try {
    fs.mkdirSync(path.dirname(DEBUG_LOG_PATH), { recursive: true });
    fs.appendFileSync(DEBUG_LOG_PATH, JSON.stringify(obj) + "\n");
  } catch (_) {}
}

const EXPECTED_PROVIDERS = [
  "google",
  "play_games",
  "apple",
  "facebook",
  "x",
  "steam",
  "wechat",
  "qq",
  "line",
  "kakao",
  "telegram",
  "naver",
  "vk",
  "one_store",
  "stove",
  "galaxy_store",
  "huawei",
  "xiaomi",
];

function stripComments(sql) {
  return sql
    .split("\n")
    .filter((line) => !/^\s*--/.test(line))
    .join("\n")
    .trim();
}

async function main() {
  let sql = fs.readFileSync(SEED_PATH, "utf8");
  sql = sql.replace(/\r\n|\r/g, "\n");
  const insertBlockRe = /INSERT\s+INTO\s+auth_providers[\s\S]*?ON\s+DUPLICATE\s+KEY\s+UPDATE[\s\S]*?;/gi;
  const extracted = [];
  let m;
  while ((m = insertBlockRe.exec(sql)) !== null) {
    extracted.push(stripComments(m[0].replace(/;\s*$/, "")));
  }
  let statements =
    extracted.length === EXPECTED_PROVIDERS.length
      ? extracted
      : sql
          .split(/;\s*\n/)
          .map((s) => stripComments(s))
          .filter((s) => s.length > 0);

  // #region agent log
  const afterSplit = { message: "after split", statementsLength: statements.length, firstChars: statements.slice(0, 3).map((s) => s.substring(0, 60)), lastChars: statements.slice(-3).map((s) => s.substring(0, 60)) };
  debugLog(afterSplit);
  fetch("http://127.0.0.1:7242/ingest/7ca0dcf4-ac1d-41ef-9d50-110bd9e0f360", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ location: "run-seed-providers.js:main", ...afterSplit, timestamp: Date.now(), hypothesisId: "H1-H4" }) }).catch(() => {});
  // #endregion

  for (let i = 0; i < statements.length; i++) {
    const stmt = statements[i];
    const isInsert = /^INSERT\s+INTO\s+auth_providers/i.test(stmt);
    const providerMatch = stmt.match(/VALUES\s*\(\s*'([^']+)'/);
    const providerKey = providerMatch ? providerMatch[1] : null;
    // #region agent log
    const loopData = { message: "before query", index: i, isInsert, providerKey, stmtLen: stmt.length };
    debugLog(loopData);
    fetch("http://127.0.0.1:7242/ingest/7ca0dcf4-ac1d-41ef-9d50-110bd9e0f360", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ location: "run-seed-providers.js:loop", data: loopData, timestamp: Date.now(), hypothesisId: "H2-H3" }) }).catch(() => {});
    // #endregion
    if (!isInsert) continue;
    try {
      await db.query(stmt + ";");
      // #region agent log
      debugLog({ message: "query ok", index: i, providerKey });
      fetch("http://127.0.0.1:7242/ingest/7ca0dcf4-ac1d-41ef-9d50-110bd9e0f360", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ location: "run-seed-providers.js:afterQuery", message: "query ok", data: { index: i, providerKey }, timestamp: Date.now(), hypothesisId: "H3" }) }).catch(() => {});
      // #endregion
    } catch (err) {
      // #region agent log
      debugLog({ message: "query failed", index: i, providerKey, errorMessage: err.message });
      fetch("http://127.0.0.1:7242/ingest/7ca0dcf4-ac1d-41ef-9d50-110bd9e0f360", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ location: "run-seed-providers.js:catch", message: "query failed", data: { index: i, providerKey, errorMessage: err.message }, timestamp: Date.now(), hypothesisId: "H3" }) }).catch(() => {});
      // #endregion
      const hint = /protocol|ENUM|truncat/i.test(err.message)
        ? " (스키마의 protocol 컬럼에 해당 값이 없을 수 있습니다. 마이그레이션 001~008 적용 후 다시 실행하세요.)"
        : "";
      throw new Error(err.message + hint);
    }
  }

  const rows = await db.query(
    "SELECT provider_key, display_name, protocol FROM auth_providers ORDER BY id"
  );
  console.log("seed-providers.sql applied:", statements.length, "statement(s).");
  console.log("auth_providers in DB:", rows.length, "row(s):");
  rows.forEach((r) => console.log("  -", r.provider_key, "(" + r.display_name + ", " + r.protocol + ")"));

  const inDb = new Set(rows.map((r) => r.provider_key));
  const missing = EXPECTED_PROVIDERS.filter((p) => !inDb.has(p));
  if (missing.length > 0) {
    console.warn("Warning: 다음 provider_key가 DB에 없습니다:", missing.join(", "));
  }
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
