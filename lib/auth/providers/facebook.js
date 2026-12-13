/**
 * Facebook Login 어댑터
 * - OAuth 2.0: dialog/oauth → code → oauth/access_token → Graph API /me
 * @see https://developers.facebook.com/docs/facebook-login/guides/advanced/manual-flow
 */
const https = require("https");
const { ProviderAdapter } = require("./adapter");

const FB_API_VERSION = "v21.0";
const AUTH_URL = `https://www.facebook.com/${FB_API_VERSION}/dialog/oauth`;
const TOKEN_URL = `https://graph.facebook.com/${FB_API_VERSION}/oauth/access_token`;
const ME_URL = `https://graph.facebook.com/${FB_API_VERSION}/me`;
const HTTP_OPTIONS = { timeout: 10000 };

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

class FacebookAdapter extends ProviderAdapter {
  async getAuthorizationUrl(params) {
    const scopes = (this.config.scopes || "email,public_profile").split(/[\s,]+/).filter(Boolean);
    const q = {
      client_id: this.config.client_id,
      redirect_uri: params.redirectUri,
      state: params.state,
      scope: scopes.join(","),
    };
    if (params.loginHint) q.login_hint = params.loginHint;
    return `${AUTH_URL}?${buildQuery(q)}`;
  }

  async exchangeCodeForTokens(code, _codeVerifier, redirectUri) {
    const q = {
      client_id: this.config.client_id,
      redirect_uri: redirectUri,
      client_secret: this.config.client_secret,
      code,
    };
    const url = `${TOKEN_URL}?${buildQuery(q)}`;
    const res = await getJson(url);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      const err = new Error(
        res.body?.error?.message || res.body?.error || "Token exchange failed"
      );
      err.statusCode = res.statusCode;
      throw err;
    }
    const body = res.body;
    const accessToken = body.access_token;
    if (!accessToken) {
      throw new Error(body.error?.message || "No access_token in response");
    }
    return { access_token: accessToken, id_token: null };
  }

  async verifyIdToken(_idToken, _nonce) {
    return {};
  }

  async getUserProfile(tokens) {
    const accessToken = tokens.access_token;
    if (!accessToken) throw new Error("No access_token from Facebook");
    const url = `${ME_URL}?fields=id,name,email&access_token=${encodeURIComponent(accessToken)}`;
    const res = await getJson(url);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(res.body?.error?.message || "Graph API /me failed");
    }
    const user = res.body;
    const subject = user.id;
    if (!subject) throw new Error("Facebook /me did not return id");
    return {
      subject: String(subject),
      email: user.email || null,
      email_verified: user.email ? true : null,
      name: user.name || null,
    };
  }
}

module.exports = { FacebookAdapter };
