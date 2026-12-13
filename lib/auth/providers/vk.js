/**
 * VK (VKontakte) Login 어댑터
 * - OAuth 2.0: authorize → code → access_token → users.get
 * @see https://dev.vk.com/api/access-token/authcode-flow
 */
const https = require("https");
const { ProviderAdapter } = require("./adapter");

const AUTH_URL = "https://oauth.vk.com/authorize";
const TOKEN_URL = "https://oauth.vk.com/access_token";
const USERS_GET_URL = "https://api.vk.com/method/users.get";
const HTTP_OPTIONS = { timeout: 10000 };
const VK_API_VERSION = "5.131";

function buildQuery(params) {
  return Object.entries(params)
    .filter(([, v]) => v != null && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");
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

class VKAdapter extends ProviderAdapter {
  async getAuthorizationUrl(params) {
    const scopes = (this.config.scopes || "email").split(/[\s,]+/).filter(Boolean);
    const q = {
      client_id: this.config.client_id,
      redirect_uri: params.redirectUri,
      response_type: "code",
      scope: scopes.join(","),
      state: params.state,
      v: VK_API_VERSION,
    };
    return `${AUTH_URL}?${buildQuery(q)}`;
  }

  async exchangeCodeForTokens(code, _codeVerifier, redirectUri) {
    const q = {
      client_id: this.config.client_id,
      client_secret: this.config.client_secret,
      redirect_uri: redirectUri,
      code,
    };
    const url = `${TOKEN_URL}?${buildQuery(q)}`;
    const res = await getJson(url);
    if (res.statusCode !== 200) {
      throw new Error(res.body?.error_description || res.body?.error || "VK token exchange failed");
    }
    const body = res.body;
    if (body.error) throw new Error(body.error_description || body.error);
    const accessToken = body.access_token;
    if (!accessToken) throw new Error("No access_token from VK");
    return {
      access_token: accessToken,
      user_id: body.user_id || null,
      email: body.email || null,
      id_token: null,
    };
  }

  async verifyIdToken(_idToken, _nonce) {
    return {};
  }

  async getUserProfile(tokens) {
    const accessToken = tokens.access_token;
    const userId = tokens.user_id;
    if (!accessToken) throw new Error("No access_token from VK");
    const q = {
      access_token: accessToken,
      v: VK_API_VERSION,
      fields: "id,first_name,last_name,screen_name,photo_max",
    };
    if (userId) q.user_ids = userId;
    const url = `${USERS_GET_URL}?${buildQuery(q)}`;
    const res = await getJson(url);
    if (res.statusCode !== 200 || res.body.error) {
      throw new Error(res.body?.error?.error_msg || "VK users.get failed");
    }
    const list = res.body.response;
    if (!Array.isArray(list) || list.length === 0) {
      throw new Error("VK users.get did not return user");
    }
    const user = list[0];
    const subject = String(user.id);
    const name = [user.first_name, user.last_name].filter(Boolean).join(" ").trim() || user.screen_name || null;
    return {
      subject,
      email: tokens.email || null,
      email_verified: null,
      name: name || null,
    };
  }
}

module.exports = { VKAdapter };
