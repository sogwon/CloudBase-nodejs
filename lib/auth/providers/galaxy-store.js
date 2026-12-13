/**
 * Galaxy Store (갤럭시 스토어 / Samsung Account) 로그인 어댑터
 * - 클라이언트가 스토어/Samsung Account에서 server auth code를 받아 exchange로 전달
 * - discovery_url에 토큰 교환 API URL 설정 (삼성 개발자 문서 참고)
 */
const https = require("https");
const { ProviderAdapter } = require("./adapter");

const HTTP_OPTIONS = { timeout: 10000 };

function getExchangeUrl(config) {
  const base =
    config.issuer ||
    process.env.AUTH_BASE_URL ||
    process.env.BASE_URL ||
    "https://auth.example.com";
  return base.replace(/\/$/, "") + "/v1/auth/oidc/galaxy_store/exchange";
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

class GalaxyStoreAdapter extends ProviderAdapter {
  async getAuthorizationUrl() {
    return getExchangeUrl(this.config);
  }

  async exchangeCodeForTokens(code, _codeVerifier, redirectUri) {
    const tokenUrl = this.config.discovery_url;
    if (!tokenUrl) throw new Error("Galaxy Store: discovery_url (token endpoint) required");
    const body = {
      grant_type: "authorization_code",
      code,
      client_id: this.config.client_id,
      client_secret: this.config.client_secret,
      redirect_uri: redirectUri || "https://localhost",
    };
    const res = await postForm(tokenUrl, body);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(res.body?.error_description || res.body?.error || "Galaxy Store token exchange failed");
    }
    const data = res.body;
    const accessToken = data.access_token;
    const subject = data.sub || data.user_id || data.uid || data.openid;
    if (!subject) throw new Error("Galaxy Store did not return user id");
    return { access_token: accessToken || subject, openid: subject, id_token: data.id_token || null };
  }

  async verifyIdToken() {
    return {};
  }

  async getUserProfile(tokens) {
    const subject = tokens.openid || tokens.access_token;
    if (!subject) throw new Error("No subject from Galaxy Store");
    return {
      subject: String(subject),
      email: null,
      email_verified: null,
      name: null,
    };
  }
}

module.exports = { GalaxyStoreAdapter };
