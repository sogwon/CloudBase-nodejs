/**
 * Telegram Login Widget 어댑터
 * - OAuth가 아닌 위젯: 클라이언트가 받은 id, first_name, username, auth_date, hash 등을 code(JSON)로 전달 → 해시 검증
 * @see https://core.telegram.org/widgets/login
 */
const crypto = require("crypto");
const { ProviderAdapter } = require("./adapter");

function verifyTelegramAuth(params, botToken) {
  const hash = params.hash;
  if (!hash) throw new Error("Telegram auth: hash required");
  const checkPairs = [];
  for (const key of Object.keys(params)) {
    if (key === "hash") continue;
    checkPairs.push(`${key}=${params[key]}`);
  }
  checkPairs.sort();
  const dataCheckString = checkPairs.join("\n");
  const secretKey = crypto.createHash("sha256").update(botToken).digest();
  const computedHash = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
  if (computedHash !== hash) throw new Error("Telegram auth: invalid hash");
  const authDate = parseInt(params.auth_date, 10);
  if (!auth_date || isNaN(authDate)) throw new Error("Telegram auth: invalid auth_date");
  const maxAge = 86400 * 2; // 2 days
  if (Math.floor(Date.now() / 1000) - authDate > maxAge) {
    throw new Error("Telegram auth: auth_date too old");
  }
  return params.id;
}

class TelegramAdapter extends ProviderAdapter {
  async getAuthorizationUrl(params) {
    const base =
      this.config.issuer ||
      process.env.AUTH_BASE_URL ||
      process.env.BASE_URL ||
      "https://auth.example.com";
    return base.replace(/\/$/, "") + "/v1/auth/oidc/telegram/exchange";
  }

  async exchangeCodeForTokens(code, _codeVerifier, _redirectUri) {
    const botToken = this.config.client_secret;
    if (!botToken) throw new Error("Telegram: client_secret (bot token) required");
    let params;
    try {
      params = typeof code === "string" ? JSON.parse(code) : code;
    } catch {
      throw new Error("Telegram auth data must be JSON in code field");
    }
    const id = verifyTelegramAuth(params, botToken);
    if (!id) throw new Error("Telegram auth: no id");
    const name = [params.first_name, params.last_name].filter(Boolean).join(" ").trim() || params.username || null;
    return {
      access_token: String(id),
      id_token: null,
      telegram_name: name,
    };
  }

  async verifyIdToken(_idToken, _nonce) {
    return {};
  }

  async getUserProfile(tokens) {
    const id = tokens.access_token;
    if (!id) throw new Error("No Telegram id");
    const name = tokens.telegram_name || null;
    return {
      subject: String(id),
      email: null,
      email_verified: null,
      name,
    };
  }
}

module.exports = { TelegramAdapter };
