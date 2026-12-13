/**
 * LINE Login 어댑터
 * - OAuth 2.0: authorize → code → token → profile
 * @see https://developers.line.biz/en/docs/line-login/
 */
const https = require("https");
const { ProviderAdapter } = require("./adapter");

const AUTH_URL = "https://access.line.me/oauth2/v2.1/authorize";
const TOKEN_URL = "https://api.line.me/oauth2/v2.1/token";
const PROFILE_URL = "https://api.line.me/v2/profile";
const HTTP_OPTIONS = { timeout: 10000 };

function buildQuery(params) {
  return Object.entries(params)
    .filter(([, v]) => v != null && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");
}

function postForm(url, body, headers = {}) {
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
        ...headers,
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

class LineAdapter extends ProviderAdapter {
  async getAuthorizationUrl(params) {
    const scopes = (this.config.scopes || "profile openid").split(/\s+/).filter(Boolean);
    const q = {
      response_type: "code",
      client_id: this.config.client_id,
      redirect_uri: params.redirectUri,
      state: params.state,
      scope: scopes.join(" "),
    };
    return `${AUTH_URL}?${buildQuery(q)}`;
  }

  async exchangeCodeForTokens(code, codeVerifier, redirectUri) {
    const body = {
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      client_id: this.config.client_id,
      client_secret: this.config.client_secret,
    };
    if (codeVerifier) body.code_verifier = codeVerifier;
    const res = await postForm(TOKEN_URL, body);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(res.body?.error_description || res.body?.error || "LINE token exchange failed");
    }
    const tokens = res.body;
    if (!tokens.access_token) throw new Error("No access_token from LINE");
    return {
      access_token: tokens.access_token,
      id_token: tokens.id_token || null,
    };
  }

  async verifyIdToken(_idToken, _nonce) {
    return {};
  }

  async getUserProfile(tokens) {
    const accessToken = tokens.access_token;
    if (!accessToken) throw new Error("No access_token from LINE");
    const res = await getJson(PROFILE_URL, accessToken);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(res.body?.message || "LINE profile failed");
    }
    const user = res.body;
    const subject = user.userId;
    if (!subject) throw new Error("LINE profile did not return userId");
    return {
      subject: String(subject),
      email: user.email || null,
      email_verified: null,
      name: user.displayName || null,
    };
  }
}

module.exports = { LineAdapter };
