/**
 * WeChat (微信) Login 어댑터
 * - OAuth 2.0: qrconnect → code → access_token (openid 포함) → userinfo
 * @see https://developers.weixin.qq.com/doc/oplatform/en/Website_App/WeChat_Login/Wechat_Login.html
 */
const https = require("https");
const { ProviderAdapter } = require("./adapter");

const AUTH_URL = "https://open.weixin.qq.com/connect/qrconnect";
const TOKEN_URL = "https://api.weixin.qq.com/sns/oauth2/access_token";
const USERINFO_URL = "https://api.weixin.qq.com/sns/userinfo";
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

class WeChatAdapter extends ProviderAdapter {
  async getAuthorizationUrl(params) {
    const q = {
      appid: this.config.client_id,
      redirect_uri: params.redirectUri,
      response_type: "code",
      scope: this.config.scopes?.trim() || "snsapi_login",
      state: params.state,
    };
    return `${AUTH_URL}?${buildQuery(q)}#wechat_redirect`;
  }

  async exchangeCodeForTokens(code, _codeVerifier, redirectUri) {
    const q = {
      appid: this.config.client_id,
      secret: this.config.client_secret,
      code,
      grant_type: "authorization_code",
    };
    const url = `${TOKEN_URL}?${buildQuery(q)}`;
    const res = await getJson(url);
    if (res.statusCode !== 200 || res.body.errcode) {
      throw new Error(res.body?.errmsg || res.body?.error_description || "Token exchange failed");
    }
    const body = res.body;
    if (!body.access_token || !body.openid) {
      throw new Error("WeChat did not return access_token or openid");
    }
    return {
      access_token: body.access_token,
      openid: body.openid,
      id_token: null,
    };
  }

  async verifyIdToken(_idToken, _nonce) {
    return {};
  }

  async getUserProfile(tokens) {
    const accessToken = tokens.access_token;
    const openid = tokens.openid;
    if (!accessToken || !openid) throw new Error("No access_token or openid from WeChat");
    const url = `${USERINFO_URL}?access_token=${encodeURIComponent(accessToken)}&openid=${encodeURIComponent(openid)}&lang=zh_CN`;
    const res = await getJson(url);
    if (res.statusCode !== 200 || res.body.errcode) {
      throw new Error(res.body?.errmsg || "WeChat userinfo failed");
    }
    const user = res.body;
    return {
      subject: String(openid),
      email: null,
      email_verified: null,
      name: user.nickname || user.openid || null,
    };
  }
}

module.exports = { WeChatAdapter };
