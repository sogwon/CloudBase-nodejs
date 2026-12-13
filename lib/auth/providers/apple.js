/**
 * Sign in with Apple 어댑터
 * - client_secret은 정적 문자열이 아니라 JWT(ES256)로 생성
 * - DB client_secret 컬럼에 JSON 저장: { "team_id", "key_id", "private_key" } (PEM 문자열)
 * @see https://developer.apple.com/documentation/signinwithapplerestapi
 */
const https = require("https");
const jwt = require("jsonwebtoken");
const jwksClient = require("jwks-rsa");
const { ProviderAdapter } = require("./adapter");

const APPLE_AUTH_URL = "https://appleid.apple.com/auth/authorize";
const APPLE_TOKEN_URL = "https://appleid.apple.com/auth/token";
const APPLE_JWKS_URL = "https://appleid.apple.com/auth/keys";
const APPLE_ISSUER = "https://appleid.apple.com";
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

function getAppleSecretConfig(config) {
  if (!config.client_secret) throw new Error("Apple client_secret (JSON) required");
  let raw = config.client_secret;
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("Apple client_secret must be JSON: { team_id, key_id, private_key }");
  }
}

/**
 * Apple 요구: client_secret = JWT, ES256, kid=Key ID,
 * payload: iss=Team ID, iat, exp (최대 6개월), aud=https://appleid.apple.com, sub=client_id
 */
function createAppleClientSecret(config) {
  const secret = getAppleSecretConfig(config);
  const { team_id, key_id, private_key } = secret;
  if (!team_id || !key_id || !private_key) {
    throw new Error("Apple client_secret JSON must include team_id, key_id, private_key");
  }
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: team_id,
    iat: now,
    exp: now + 15777000, // ~6 months
    aud: APPLE_ISSUER,
    sub: config.client_id,
  };
  return jwt.sign(payload, private_key.replace(/\\n/g, "\n"), {
    algorithm: "ES256",
    keyid: key_id,
    header: { alg: "ES256", kid: key_id },
  });
}

class AppleAdapter extends ProviderAdapter {
  constructor(config) {
    super(config);
    this._jwksClient = null;
  }

  _getJwksClient() {
    if (this._jwksClient) return this._jwksClient;
    this._jwksClient = jwksClient({
      jwksUri: APPLE_JWKS_URL,
      cache: true,
      cacheMaxAge: 600000,
      rateLimit: true,
    });
    return this._jwksClient;
  }

  async getAuthorizationUrl(params) {
    const scopes = (this.config.scopes || "openid email name").split(/\s+/).filter(Boolean);
    const q = {
      response_type: "code",
      response_mode: "query",
      client_id: this.config.client_id,
      redirect_uri: params.redirectUri,
      scope: scopes.join(" "),
      state: params.state,
    };
    if (params.nonce) q.nonce = params.nonce;
    if (params.codeChallenge) {
      q.code_challenge = params.codeChallenge;
      q.code_challenge_method = params.codeChallengeMethod || "S256";
    }
    return `${APPLE_AUTH_URL}?${buildQuery(q)}`;
  }

  async exchangeCodeForTokens(code, codeVerifier, redirectUri) {
    const clientSecret = createAppleClientSecret(this.config);
    const body = {
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      client_id: this.config.client_id,
      client_secret: clientSecret,
    };
    if (codeVerifier) body.code_verifier = codeVerifier;

    const res = await postForm(APPLE_TOKEN_URL, body);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      const err = new Error(
        res.body?.error_description || res.body?.error || "Token exchange failed"
      );
      err.statusCode = res.statusCode;
      throw err;
    }
    return res.body;
  }

  getSigningKey(header, callback) {
    this._getJwksClient().getSigningKey(header.kid, (err, key) => {
      if (err) return callback(err);
      const signingKey = key?.publicKey || key?.rsaPublicKey;
      callback(null, signingKey);
    });
  }

  async verifyIdToken(idToken, nonce) {
    return new Promise((resolve, reject) => {
      jwt.verify(
        idToken,
        (header, cb) => this.getSigningKey(header, cb),
        {
          algorithms: ["ES256"],
          issuer: APPLE_ISSUER,
          audience: this.config.client_id,
          clockTolerance: 60,
        },
        (err, payload) => {
          if (err) return reject(err);
          if (nonce && payload.nonce !== nonce) return reject(new Error("nonce mismatch"));
          resolve(payload);
        }
      );
    });
  }

  async getUserProfile(tokens) {
    if (!tokens.id_token) throw new Error("Apple did not return id_token");
    const claims = await this.verifyIdToken(tokens.id_token);
    // name은 최초 1회만 Apple이 전달하며, exchange 응답에는 없음. 클라이언트가 전달할 경우 별도 처리 가능.
    return {
      subject: claims.sub,
      email: claims.email || null,
      email_verified: claims.email_verified ?? null,
      name: claims.name || null,
    };
  }
}

module.exports = { AppleAdapter };
