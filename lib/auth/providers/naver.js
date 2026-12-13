/**
 * Naver (네이버) Login 어댑터
 * - OAuth 2.0: authorize → code → token → v1/nid/me
 * @see https://developers.naver.com/docs/login/api/api.md
 */
const https = require("https");
const { ProviderAdapter } = require("./adapter");

const AUTH_URL = "https://nid.naver.com/oauth2.0/authorize";
const TOKEN_URL = "https://nid.naver.com/oauth2.0/token";
const USER_ME_URL = "https://openapi.naver.com/v1/nid/me";
const HTTP_OPTIONS = { timeout: 10000 };

function buildQuery(params) {
  return Object.entries(params)
    .filter(([, v]) => v != null && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");
}

function postForm(url, body) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const data = typeof body === "string" ? body : new URLSearchParams(body).toString();
    const opts = {
      hostname: u.hostname,
      port: u.port || 443,
      path: u.pathname + u.search,
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Content-Length": Buffer.byteLength(data),
        Accept: "application/json",
      },
      ...HTTP_OPTIONS,
    };
    const req = https.request(opts, (res) => {
      let buf = "";
      res.on("data", (ch) => (buf += ch));
      res.on("end", () => {
        try {
          resolve({ statusCode: res.statusCode, body: JSON.parse(buf) });
        } catch {
          resolve({ statusCode: res.statusCode, body: buf });
        }
      });
    });
    req.on("error", reject);
    req.write(data);
    req.end();
  });
}

function getJson(url, accessToken) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const headers = { Accept: "application/json" };
    if (accessToken) headers.Authorization = "Bearer " + accessToken;
    const opts = {
      hostname: u.hostname,
      port: u.port || 443,
      path: u.pathname + u.search,
      method: "GET",
      headers,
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

class NaverAdapter extends ProviderAdapter {
  async getAuthorizationUrl(params) {
    const q = {
      response_type: "code",
      client_id: this.config.client_id,
      redirect_uri: params.redirectUri,
      state: params.state,
      scope: (this.config.scopes || "name email profile_image").trim().split(/\s+/).filter(Boolean).join(" "),
    };
    return `${AUTH_URL}?${buildQuery(q)}`;
  }

  async exchangeCodeForTokens(code, _codeVerifier, redirectUri) {
    const body = {
      grant_type: "authorization_code",
      client_id: this.config.client_id,
      client_secret: this.config.client_secret,
      code,
      state: "state",
      redirect_uri: redirectUri,
    };
    const res = await postForm(TOKEN_URL, body);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(res.body?.error_description || res.body?.error || "Naver token exchange failed");
    }
    const tokens = res.body;
    if (!tokens.access_token) throw new Error("No access_token from Naver");
    return {
      access_token: tokens.access_token,
      id_token: null,
    };
  }

  async verifyIdToken(_idToken, _nonce) {
    return {};
  }

  async getUserProfile(tokens) {
    const accessToken = tokens.access_token;
    if (!accessToken) throw new Error("No access_token from Naver");
    const res = await getJson(USER_ME_URL, accessToken);
    if (res.statusCode !== 200 || res.body.resultcode !== "00") {
      throw new Error(res.body?.message || "Naver user/me failed");
    }
    const user = res.body.response || {};
    const subject = user.id;
    if (!subject) throw new Error("Naver did not return id");
    return {
      subject: String(subject),
      email: user.email || null,
      email_verified: null,
      name: user.name || user.nickname || null,
    };
  }
}

module.exports = { NaverAdapter };
