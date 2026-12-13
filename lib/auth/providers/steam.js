/**
 * Steam Login 어댑터 (OpenID 2.0)
 * - checkid_setup → Steam 리다이렉트 → 클라이언트가 OpenID 응답 파라미터를 code(JSON)로 전달 → check_authentication 검증
 * - client_secret에 Steam Web API Key를 넣으면 GetPlayerSummaries로 닉네임 조회
 * @see https://steamcommunity.com/openid/login
 */
const https = require("https");
const { ProviderAdapter } = require("./adapter");

const STEAM_OPENID_URL = "https://steamcommunity.com/openid/login";
const STEAM_API_SUMMARIES = "https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/";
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
        Accept: "text/plain",
      },
      ...HTTP_OPTIONS,
    };
    const req = https.request(opts, (res) => {
      let buf = "";
      res.on("data", (ch) => (buf += ch));
      res.on("end", () => resolve({ statusCode: res.statusCode, body: buf }));
    });
    req.on("error", reject);
    req.write(data);
    req.end();
  });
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
            resolve(JSON.parse(buf));
          } catch {
            reject(new Error("Invalid JSON from Steam API"));
          }
        });
      })
      .on("error", reject)
      .end();
  });
}

function extractSteamId(claimedId) {
  if (!claimedId || typeof claimedId !== "string") return null;
  const m = claimedId.match(/^https?:\/\/steamcommunity\.com\/openid\/id\/(\d+)$/);
  return m ? m[1] : null;
}

class SteamAdapter extends ProviderAdapter {
  async getAuthorizationUrl(params) {
    const realm =
      this.config.issuer ||
      (params.redirectUri ? new URL(params.redirectUri).origin : null) ||
      "https://localhost";
    const returnTo =
      params.redirectUri +
      (params.redirectUri.includes("?") ? "&" : "?") +
      "state=" + encodeURIComponent(params.state);
    const q = {
      "openid.ns": "http://specs.openid.net/auth/2.0",
      "openid.mode": "checkid_setup",
      "openid.return_to": returnTo,
      "openid.realm": realm,
      "openid.identity": "http://specs.openid.net/auth/2.0/identifier_select",
      "openid.claimed_id": "http://specs.openid.net/auth/2.0/identifier_select",
    };
    return `${STEAM_OPENID_URL}?${buildQuery(q)}`;
  }

  async exchangeCodeForTokens(code, _codeVerifier, redirectUri) {
    let params;
    try {
      params = typeof code === "string" ? JSON.parse(code) : code;
    } catch {
      throw new Error("Steam OpenID response must be JSON in code field");
    }
    const openidMode = params["openid.mode"] || params.openid_mode;
    if (openidMode !== "id_res") {
      throw new Error("Invalid OpenID mode");
    }
    const body = {
      "openid.mode": "check_authentication",
      "openid.ns": params["openid.ns"] || params.openid_ns,
      "openid.op_endpoint": params["openid.op_endpoint"] || params.openid_op_endpoint,
      "openid.claimed_id": params["openid.claimed_id"] || params.openid_claimed_id,
      "openid.identity": params["openid.identity"] || params.openid_identity,
      "openid.return_to": params["openid.return_to"] || params.openid_return_to,
      "openid.response_nonce": params["openid.response_nonce"] || params.openid_response_nonce,
      "openid.assoc_handle": params["openid.assoc_handle"] || params.openid_assoc_handle,
      "openid.signed": params["openid.signed"] || params.openid_signed,
      "openid.sig": params["openid.sig"] || params.openid_sig,
    };
    const res = await postForm(STEAM_OPENID_URL, new URLSearchParams(body).toString());
    const text = (res.body || "").trim();
    if (res.statusCode !== 200 || !/is_valid\s*:\s*true/i.test(text)) {
      throw new Error("Steam OpenID verification failed");
    }
    const claimedId = body["openid.claimed_id"];
    const steamId = extractSteamId(claimedId);
    if (!steamId) throw new Error("Could not extract Steam ID from claimed_id");
    return { access_token: steamId, id_token: null };
  }

  async verifyIdToken(_idToken, _nonce) {
    return {};
  }

  async getUserProfile(tokens) {
    const steamId = tokens.access_token;
    if (!steamId) throw new Error("No Steam ID from OpenID");
    let name = null;
    const apiKey = this.config.client_secret;
    if (apiKey) {
      try {
        const url = `${STEAM_API_SUMMARIES}?key=${encodeURIComponent(apiKey)}&steamids=${encodeURIComponent(steamId)}`;
        const data = await getJson(url);
        const players = data?.response?.players;
        if (Array.isArray(players) && players.length > 0) {
          name = players[0].personaname || players[0].realname || null;
        }
      } catch (_) {
        // optional: ignore API errors, subject only
      }
    }
    return {
      subject: String(steamId),
      email: null,
      email_verified: null,
      name,
    };
  }
}

module.exports = { SteamAdapter };
