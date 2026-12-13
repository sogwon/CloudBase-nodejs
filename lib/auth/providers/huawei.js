/**
 * Huawei AppGallery (화웨이 앱갤러리 / HUAWEI ID) 로그인 어댑터
 * - OAuth 2.0: client가 authorization code 전달 → token → user info
 * @see https://developer.huawei.com/consumer/en/hms/huawei-accountkit/
 */
const https = require("https");
const { ProviderAdapter } = require("./adapter");

const AUTH_URL = "https://oauth-login.cloud.huawei.com/oauth2/v3/authorize";
const TOKEN_URL = "https://oauth-login.cloud.huawei.com/oauth2/v3/token";
const USERINFO_URL = "https://account.cloud.huawei.com/rest.php?nsp_svc=account.open.getUserInfo";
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

class HuaweiAdapter extends ProviderAdapter {
  async getAuthorizationUrl(params) {
    const scopes = (this.config.scopes || "openid profile").trim().split(/\s+/).filter(Boolean);
    const q = {
      response_type: "code",
      client_id: this.config.client_id,
      redirect_uri: params.redirectUri,
      scope: scopes.join(" "),
      state: params.state,
      access_type: "offline",
    };
    return `${AUTH_URL}?${buildQuery(q)}`;
  }

  async exchangeCodeForTokens(code, _codeVerifier, redirectUri) {
    const body = {
      grant_type: "authorization_code",
      code,
      client_id: this.config.client_id,
      client_secret: this.config.client_secret,
      redirect_uri: redirectUri,
    };
    const res = await postForm(TOKEN_URL, body);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(res.body?.error_description || res.body?.error || "Huawei token exchange failed");
    }
    const data = res.body;
    if (!data.access_token) throw new Error("No access_token from Huawei");
    return {
      access_token: data.access_token,
      openid: data.openid || null,
      id_token: data.id_token || null,
    };
  }

  async verifyIdToken() {
    return {};
  }

  async getUserProfile(tokens) {
    const accessToken = tokens.access_token;
    const openid = tokens.openid;
    if (!accessToken) throw new Error("No access_token from Huawei");
    let subject = openid;
    let name = null;
    try {
      const url = `${USERINFO_URL}&access_token=${encodeURIComponent(accessToken)}`;
      const res = await getJson(url, accessToken);
      if (res.statusCode === 200 && res.body) {
        const user = res.body;
        subject = user.openID || user.openid || user.sub || openid;
        name = user.displayName || user.nickname || user.name || null;
      }
    } catch (_) {
      if (!subject) subject = accessToken;
    }
    if (!subject) subject = accessToken;
    return {
      subject: String(subject),
      email: null,
      email_verified: null,
      name,
    };
  }
}

module.exports = { HuaweiAdapter };
