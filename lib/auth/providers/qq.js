/**
 * QQ Connect 로그인 어댑터
 * - OAuth 2.0: authorize → code → token → (me로 openid) → get_user_info
 * @see https://connect.qq.com/
 */
const https = require("https");
const { ProviderAdapter } = require("./adapter");

const AUTH_URL = "https://graph.qq.com/oauth2.0/authorize";
const TOKEN_URL = "https://graph.qq.com/oauth2.0/token";
const ME_URL = "https://graph.qq.com/oauth2.0/me";
const USERINFO_URL = "https://graph.qq.com/user/get_user_info";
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
        res.on("end", () => resolve({ statusCode: res.statusCode, body: buf }));
      })
      .on("error", reject)
      .end();
  });
}

function parseTokenResponse(body) {
  const params = new URLSearchParams(body);
  const accessToken = params.get("access_token");
  const err = params.get("error");
  if (err) throw new Error(params.get("error_description") || err);
  return accessToken;
}

function parseMeResponse(body) {
  const m = body.match(/callback\s*\(\s*(\{[\s\S]*?\})\s*\)/);
  const json = m ? m[1] : body;
  const data = JSON.parse(json);
  if (data.error) throw new Error(data.error_description || data.error);
  return data.openid;
}

function getJson(url) {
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

class QQAdapter extends ProviderAdapter {
  async getAuthorizationUrl(params) {
    const q = {
      response_type: "code",
      client_id: this.config.client_id,
      redirect_uri: params.redirectUri,
      state: params.state,
      scope: (this.config.scopes || "get_user_info").trim().split(/\s+/).filter(Boolean).join(","),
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
    if (res.statusCode !== 200) throw new Error("QQ token request failed");
    const accessToken = parseTokenResponse(res.body);
    if (!accessToken) throw new Error("No access_token from QQ");

    const meUrl = `${ME_URL}?access_token=${encodeURIComponent(accessToken)}`;
    const meRes = await getUrl(meUrl);
    if (meRes.statusCode !== 200) throw new Error("QQ get openid failed");
    const openid = parseMeResponse(meRes.body);
    if (!openid) throw new Error("No openid from QQ");

    return { access_token: accessToken, openid, id_token: null };
  }

  async verifyIdToken(_idToken, _nonce) {
    return {};
  }

  async getUserProfile(tokens) {
    const accessToken = tokens.access_token;
    const openid = tokens.openid;
    if (!accessToken || !openid) throw new Error("No access_token or openid from QQ");
    const url = `${USERINFO_URL}?access_token=${encodeURIComponent(accessToken)}&oauth_consumer_key=${encodeURIComponent(this.config.client_id)}&openid=${encodeURIComponent(openid)}`;
    const res = await getJson(url);
    if (res.statusCode !== 200 || res.body.ret !== 0) {
      throw new Error(res.body?.msg || "QQ get_user_info failed");
    }
    const user = res.body;
    const name = user.nickname || null;
    return {
      subject: String(openid),
      email: null,
      email_verified: null,
      name: name || null,
    };
  }
}

module.exports = { QQAdapter };
