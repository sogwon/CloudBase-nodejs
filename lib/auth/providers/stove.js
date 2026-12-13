/**
 * Smilegate Stove (스마일게이트 스토브) 로그인 어댑터
 * - 클라이언트가 Game User Access Token을 받아 code로 전달 → 서버에서 토큰 검증/사용자 조회
 * - discovery_url에 사용자 정보 API URL 설정 (미설정 시 api.onstove.com 기반 시도)
 */
const https = require("https");
const { ProviderAdapter } = require("./adapter");

const DEFAULT_USER_URL = "https://api.onstove.com/auth/v5/user";
const HTTP_OPTIONS = { timeout: 10000 };

function getExchangeUrl(config) {
  const base =
    config.issuer ||
    process.env.AUTH_BASE_URL ||
    process.env.BASE_URL ||
    "https://auth.example.com";
  return base.replace(/\/$/, "") + "/v1/auth/oidc/stove/exchange";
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

class StoveAdapter extends ProviderAdapter {
  async getAuthorizationUrl() {
    return getExchangeUrl(this.config);
  }

  async exchangeCodeForTokens(code, _codeVerifier, _redirectUri) {
    if (!code) throw new Error("Stove: Game User Access Token (code) required");
    const userUrl = this.config.discovery_url || DEFAULT_USER_URL;
    const res = await getJson(userUrl, code);
    if (res.statusCode === 401 || res.statusCode === 403) {
      throw new Error("Stove: invalid or expired token");
    }
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(res.body?.message || res.body?.error || "Stove user request failed");
    }
    const data = res.body?.data || res.body;
    const subject = data?.memberNo ?? data?.member_no ?? data?.user_id ?? data?.id ?? data?.sub;
    if (!subject) throw new Error("Stove did not return user id");
    return {
      access_token: code,
      openid: String(subject),
      stove_name: data?.nickname ?? data?.name ?? null,
      id_token: null,
    };
  }

  async verifyIdToken() {
    return {};
  }

  async getUserProfile(tokens) {
    const subject = tokens.openid || tokens.access_token;
    if (!subject) throw new Error("No subject from Stove");
    return {
      subject: String(tokens.openid || subject),
      email: null,
      email_verified: null,
      name: tokens.stove_name || null,
    };
  }
}

module.exports = { StoveAdapter };
