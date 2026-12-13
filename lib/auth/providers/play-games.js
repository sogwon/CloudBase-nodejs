/**
 * Google Play Games Sign-In 어댑터
 * - 클라이언트(Android/iOS/Web)가 Play Games SDK로 server auth code를 받아 백엔드로 전달
 * - 백엔드: code → Google token endpoint로 교환 → Play Games API로 플레이어 정보 조회
 * @see https://developer.android.com/games/pgs/android/server-access
 */
const https = require("https");
const { ProviderAdapter } = require("./adapter");

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const PLAY_GAMES_ME_URL = "https://www.googleapis.com/games/v1/players/me";
const HTTP_OPTIONS = { timeout: 10000 };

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
    const opts = {
      hostname: u.hostname,
      port: u.port || 443,
      path: u.pathname + u.search,
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: "Bearer " + accessToken,
      },
      ...HTTP_OPTIONS,
    };
    https
      .request(opts, (res) => {
        let buf = "";
        res.on("data", (ch) => (buf += ch));
        res.on("end", () => {
          try {
            resolve(JSON.parse(buf));
          } catch {
            reject(new Error("Invalid JSON from Play Games API"));
          }
        });
      })
      .on("error", reject)
      .end();
  });
}

class PlayGamesAdapter extends ProviderAdapter {
  /**
   * Play Games는 브라우저 리다이렉트가 아니라 클라이언트 SDK → server auth code → exchange.
   * 클라이언트가 코드를 받은 뒤 POST할 exchange URL을 반환한다.
   */
  async getAuthorizationUrl(params) {
    const base =
      this.config.exchange_base_url ||
      process.env.AUTH_BASE_URL ||
      process.env.BASE_URL ||
      "https://auth.example.com";
    return (
      base.replace(/\/$/, "") +
      "/v1/auth/oidc/play_games/exchange"
    );
  }

  async exchangeCodeForTokens(code, _codeVerifier, redirectUri) {
    const body = {
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri || this.config.default_redirect_uri || "https://localhost",
      client_id: this.config.client_id,
    };
    if (this.config.client_secret) {
      body.client_secret = this.config.client_secret;
    }

    const res = await postForm(TOKEN_URL, body);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      const err = new Error(
        res.body?.error_description || res.body?.error || "Token exchange failed"
      );
      err.statusCode = res.statusCode;
      throw err;
    }
    return res.body;
  }

  async verifyIdToken(_idToken, _nonce) {
    return {};
  }

  async getUserProfile(tokens) {
    const accessToken = tokens.access_token;
    if (!accessToken) throw new Error("No access_token from Play Games");
    const player = await getJson(PLAY_GAMES_ME_URL, accessToken);
    const subject = player.playerId || player.id || player.player_id;
    if (!subject) throw new Error("Play Games API did not return player id");
    return {
      subject: String(subject),
      email: player.email || null,
      email_verified: null,
      name: player.displayName || player.name || null,
    };
  }
}

module.exports = { PlayGamesAdapter };
