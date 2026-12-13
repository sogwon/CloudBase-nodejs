/**
 * Kakao (카카오) Login 어댑터
 * - OAuth 2.0: authorize → code → token → v2/user/me
 * @see https://developers.kakao.com/docs/latest/en/kakaologin/rest-api
 */
const https = require("https");
const { ProviderAdapter } = require("./adapter");

const AUTH_URL = "https://kauth.kakao.com/oauth/authorize";
const TOKEN_URL = "https://kauth.kakao.com/oauth/token";
const USER_ME_URL = "https://kapi.kakao.com/v2/user/me";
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

class KakaoAdapter extends ProviderAdapter {
  async getAuthorizationUrl(params) {
    const q = {
      client_id: this.config.client_id,
      redirect_uri: params.redirectUri,
      response_type: "code",
      state: params.state,
      scope: (this.config.scopes || "profile_nickname account_email").trim().split(/\s+/).filter(Boolean).join(" "),
    };
    return `${AUTH_URL}?${buildQuery(q)}`;
  }

  async exchangeCodeForTokens(code, _codeVerifier, redirectUri) {
    const body = {
      grant_type: "authorization_code",
      client_id: this.config.client_id,
      redirect_uri: redirectUri,
      code,
      client_secret: this.config.client_secret || undefined,
    };
    const res = await postForm(TOKEN_URL, body);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(res.body?.error_description || res.body?.error || "Kakao token exchange failed");
    }
    const tokens = res.body;
    if (!tokens.access_token) throw new Error("No access_token from Kakao");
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
    if (!accessToken) throw new Error("No access_token from Kakao");
    const res = await getJson(USER_ME_URL, accessToken);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(res.body?.msg || res.body?.error_description || "Kakao user/me failed");
    }
    const user = res.body;
    const subject = user.id;
    if (!subject) throw new Error("Kakao user/me did not return id");
    const kakaoAccount = user.kakao_account || {};
    const name = user.properties?.nickname || kakaoAccount?.profile?.nickname || null;
    const email = kakaoAccount?.email || null;
    return {
      subject: String(subject),
      email: email || null,
      email_verified: kakaoAccount?.is_email_valid ?? null,
      name: name || null,
    };
  }
}

module.exports = { KakaoAdapter };
