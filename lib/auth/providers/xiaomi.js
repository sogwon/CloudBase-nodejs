/**
 * Xiaomi (샤오미 / Mi Account) 로그인 어댑터
 * - OAuth 2.0: authorize → code → token → user profile
 * @see https://dev.mi.com/docs/passport/en/open-api/
 */
const https = require("https");
const { ProviderAdapter } = require("./adapter");

const AUTH_URL = "https://account.xiaomi.com/oauth2/authorize";
const TOKEN_URL = "https://account.xiaomi.com/oauth2/token";
const PROFILE_URL = "https://open.account.xiaomi.com/user/profile";
const HTTP_OPTIONS = { timeout: 10000 };

function buildQuery(params) {
  return Object.entries(params)
    .filter(([, v]) => v != null && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");
}

function getUrl(url) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const opts = {
      hostname: u.hostname,
      port: u.port || 443,
      path: u.pathname + u.search,
      method: "GET",
      headers: { Accept: "application/json" },
      ...HTTP_OPTIONS,
    };
    https
      .request(opts, (res) => {
        let buf = "";
        res.on("data", (ch) => (buf += ch));
        res.on("end", () => {
          try {
            resolve({ statusCode: res.statusCode, body: JSON.parse(buf) });
          } catch {
            resolve({ statusCode: res.statusCode, body: buf });
          }
        });
      })
      .on("error", reject)
      .end();
  });
}

function getJson(url, token) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const opts = {
      hostname: u.hostname,
      port: u.port || 443,
      path: u.pathname + u.search,
      method: "GET",
      headers: { Accept: "application/json" },
      ...HTTP_OPTIONS,
    };
    https
      .request(opts, (res) => {
        let buf = "";
        res.on("data", (ch) => (buf += ch));
        res.on("end", () => {
          try {
            resolve({ statusCode: res.statusCode, body: JSON.parse(buf) });
          } catch {
            resolve({ statusCode: res.statusCode, body: buf });
          }
        });
      })
      .on("error", reject)
      .end();
  });
}

class XiaomiAdapter extends ProviderAdapter {
  async getAuthorizationUrl(params) {
    const scopes = (this.config.scopes || "1").trim().split(/\s+/).filter(Boolean);
    const q = {
      response_type: "code",
      client_id: this.config.client_id,
      redirect_uri: params.redirectUri,
      scope: scopes.join(" "),
      state: params.state,
    };
    return `${AUTH_URL}?${buildQuery(q)}`;
  }

  async exchangeCodeForTokens(code, _codeVerifier, redirectUri) {
    const q = {
      grant_type: "authorization_code",
      client_id: this.config.client_id,
      client_secret: this.config.client_secret,
      code,
      redirect_uri: redirectUri,
    };
    const url = `${TOKEN_URL}?${buildQuery(q)}`;
    const res = await getUrl(url);
    if (res.statusCode !== 200) {
      throw new Error(res.body?.error_description || res.body?.error || "Xiaomi token exchange failed");
    }
    const data = res.body;
    if (data.error) throw new Error(data.error_description || data.error);
    const accessToken = data.access_token;
    const openId = data.openId || data.openid;
    if (!accessToken) throw new Error("No access_token from Xiaomi");
    return {
      access_token: accessToken,
      openid: openId || null,
      id_token: null,
    };
  }

  async verifyIdToken() {
    return {};
  }

  async getUserProfile(tokens) {
    const accessToken = tokens.access_token;
    const openid = tokens.openid;
    if (!accessToken) throw new Error("No access_token from Xiaomi");
    let name = null;
    try {
      const url = `${PROFILE_URL}?clientId=${encodeURIComponent(this.config.client_id)}&token=${encodeURIComponent(accessToken)}`;
      const res = await getJson(url);
      if (res.statusCode === 200 && res.body) {
        const data = res.body.data || res.body;
        name = data.miliaoNick ?? data.nickname ?? data.name ?? null;
      }
    } catch (_) {}
    const subject = openid || accessToken;
    return {
      subject: String(subject),
      email: null,
      email_verified: null,
      name,
    };
  }
}

module.exports = { XiaomiAdapter };
