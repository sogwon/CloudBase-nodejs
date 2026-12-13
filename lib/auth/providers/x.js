/**
 * X (Twitter) Login 어댑터
 * - OAuth 2.0 Authorization Code + PKCE 필수
 * - Authorization → code → token → GET /2/users/me
 * @see https://docs.x.com/fundamentals/authentication/oauth-2-0/user-access-token
 */
const https = require("https");
const { ProviderAdapter } = require("./adapter");

const AUTH_URL = "https://twitter.com/i/oauth2/authorize";
const TOKEN_URL = "https://api.twitter.com/2/oauth2/token";
const USERS_ME_URL = "https://api.twitter.com/2/users/me";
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

class XAdapter extends ProviderAdapter {
  async getAuthorizationUrl(params) {
    const scopes = (this.config.scopes || "users.read tweet.read").split(/\s+/).filter(Boolean);
    const q = {
      response_type: "code",
      client_id: this.config.client_id,
      redirect_uri: params.redirectUri,
      scope: scopes.join(" "),
      state: params.state,
      code_challenge: params.codeChallenge,
      code_challenge_method: params.codeChallengeMethod || "S256",
    };
    return `${AUTH_URL}?${buildQuery(q)}`;
  }

  async exchangeCodeForTokens(code, codeVerifier, redirectUri) {
    if (!codeVerifier) throw new Error("X OAuth 2.0 requires code_verifier (PKCE)");
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      code_verifier: codeVerifier,
    });
    const basic = Buffer.from(
      `${this.config.client_id}:${this.config.client_secret || ""}`
    ).toString("base64");
    const res = await postForm(TOKEN_URL, body.toString(), {
      Authorization: "Basic " + basic,
    });
    if (res.statusCode < 200 || res.statusCode >= 300) {
      const err = new Error(
        res.body?.error_description || res.body?.error || "Token exchange failed"
      );
      err.statusCode = res.statusCode;
      throw err;
    }
    const tokens = res.body;
    if (!tokens.access_token) throw new Error("No access_token in response");
    return {
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token || null,
      expires_in: tokens.expires_in,
      id_token: null,
    };
  }

  async verifyIdToken(_idToken, _nonce) {
    return {};
  }

  async getUserProfile(tokens) {
    const accessToken = tokens.access_token;
    if (!accessToken) throw new Error("No access_token from X");
    const res = await getJson(USERS_ME_URL + "?user.fields=id,name,username,profile_image_url", accessToken);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(res.body?.detail || res.body?.title || "X users/me failed");
    }
    const user = res.body?.data;
    if (!user) throw new Error("X users/me did not return data");
    const subject = user.id;
    if (!subject) throw new Error("X user object missing id");
    return {
      subject: String(subject),
      email: user.email || null,
      email_verified: null,
      name: user.name || user.username || null,
    };
  }
}

module.exports = { XAdapter };
