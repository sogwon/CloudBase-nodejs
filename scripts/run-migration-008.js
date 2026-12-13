/**
 * 기존 DB: auth_providers.protocol에 one_store, stove, galaxy_store, huawei, xiaomi 추가
 * 실행: node scripts/run-migration-008.js
 */
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "..", ".env") });
const db = require("../lib/db");

const SQL = `
ALTER TABLE auth_providers
  MODIFY COLUMN protocol ENUM('oidc','oauth2','saml','play_games','apple','facebook','x','steam','wechat','qq','line','kakao','telegram','naver','vk','one_store','stove','galaxy_store','huawei','xiaomi') NOT NULL DEFAULT 'oidc';
`;

async function main() {
  try {
    await db.query(SQL);
    console.log("Migration 008 applied: auth_providers.protocol now includes one_store, stove, galaxy_store, huawei, xiaomi.");
  } catch (err) {
    if (err.code === "ER_PARSE_ERROR" || err.message?.includes("Unknown column")) {
      console.error("Migration may already be applied or schema differs:", err.message);
    } else {
      console.error("Migration failed:", err.message);
    }
    process.exit(1);
  }
  process.exit(0);
}

main();
