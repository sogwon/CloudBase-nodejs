# Auth API Guide

이 문서는 `nodejs-login` 프로젝트의 인증 API 사용 방법을 정리한 가이드입니다.

- Base URL (로컬): `http://localhost:3000`
- API Prefix: `/v1/auth`
- Content-Type: `application/json`

## 1) 공통 응답 포맷

### 성공 응답

```json
{
  "success": true
}
```

필요한 데이터는 `success`와 함께 추가 필드로 반환됩니다.

### 실패 응답

```json
{
  "success": false,
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Invalid email or password",
    "details": {}
  }
}
```

주요 에러 코드:

- `INVALID_REQUEST`
- `INVALID_CREDENTIALS`
- `UNAUTHORIZED`
- `REFRESH_TOKEN_REUSED`
- `FORBIDDEN`
- `NOT_FOUND`
- `CONFLICT`
- `RATE_LIMITED`
- `INTERNAL_ERROR`

## 2) 인증 모델 요약

- Access Token: JWT, 기본 900초(15분)
- Refresh Token: Opaque 문자열, 기본 2,592,000초(30일)
- Refresh Rotation: refresh 호출 시 새 refresh 발급, 이전 토큰 폐기
- Reuse Detection: 회전된 이전 refresh 재사용 시 세션 revoke + `REFRESH_TOKEN_REUSED`

## 3) 사전 준비

1. `.env` 설정
2. DB 스키마 적용

```bash
mysql -h <DB_HOST> -P <DB_PORT> -u <DB_USER> -p <DB_NAME> < sql/schema.sql
mysql -h <DB_HOST> -P <DB_PORT> -u <DB_USER> -p <DB_NAME> < sql/seed-providers.sql
```

3. 서버 실행

```bash
npm start
```

## 4) 엔드포인트 상세

---

### GET `/v1/auth/providers`

로그인 가능한 Provider 목록을 반환합니다.

#### Example

```bash
curl -X GET http://localhost:3000/v1/auth/providers
```

#### Response

```json
{
  "success": true,
  "providers": [
    {
      "provider": "google",
      "type": "oidc",
      "displayName": "Google",
      "enabled": true,
      "authUrl": "https://auth.example.com/v1/auth/oidc/google/start",
      "scopes": ["openid", "email", "profile"]
    }
  ]
}
```

---

### POST `/v1/auth/oidc/:provider/start`

OIDC/OAuth 로그인 시작 URL을 생성합니다. (PKCE, state, nonce)

#### Request

```json
{
  "clientType": "web",
  "redirectUri": "https://app.example.com/auth/callback",
  "codeChallenge": "your_code_challenge",
  "codeChallengeMethod": "S256",
  "state": "random_state",
  "nonce": "random_nonce",
  "loginHint": "user@example.com",
  "linking": false
}
```

#### Example

```bash
curl -X POST http://localhost:3000/v1/auth/oidc/google/start \
  -H "Content-Type: application/json" \
  -d '{
    "clientType":"web",
    "redirectUri":"https://app.example.com/auth/callback",
    "codeChallenge":"abc123",
    "codeChallengeMethod":"S256",
    "state":"state123",
    "nonce":"nonce123"
  }'
```

#### Response

```json
{
  "success": true,
  "authorizationUrl": "https://accounts.google.com/o/oauth2/v2/auth?...",
  "state": "state123"
}
```

---

### POST `/v1/auth/oidc/:provider/exchange`

인가 코드를 IdP 토큰으로 교환하고, 서비스 토큰(access/refresh)을 발급합니다.

#### Request

```json
{
  "code": "auth_code_from_idp",
  "redirectUri": "https://app.example.com/auth/callback",
  "codeVerifier": "code_verifier_if_needed",
  "state": "state123",
  "device": {
    "deviceId": "device-uuid",
    "platform": "ios",
    "appVersion": "1.2.3"
  }
}
```

#### Response

```json
{
  "success": true,
  "user": {
    "id": "u_123",
    "email": "a@b.com"
  },
  "tokens": {
    "accessToken": "jwt...",
    "expiresIn": 900,
    "refreshToken": "opaque...",
    "refreshExpiresIn": 2592000
  },
  "isNewUser": false
}
```

#### Google Play Games (provider: `play_games`)

Google과 별도로 **Google Play Games** 로그인을 지원합니다. 브라우저 리다이렉트가 아니라 클라이언트(Android/iOS/Web)에서 Play Games SDK로 **server auth code**를 받은 뒤, 백엔드 exchange로 전달하는 방식입니다.

1. **POST `/v1/auth/oidc/play_games/start`**  
   - `redirectUri`: Play Console에 등록한 redirect URI(예: `https://localhost`).  
   - 응답에 `authorizationUrl`(실제로는 exchange URL), `state`, `serverAuthCodeFlow: true`가 포함됩니다.
2. 클라이언트: Play Games SDK로 로그인 후 **server auth code**를 획득합니다.
3. **POST `/v1/auth/oidc/play_games/exchange`**  
   - Body: `{ "code": "<server_auth_code>", "redirectUri": "<Play Console에 등록한 값>", "state": "<start에서 받은 state>" }`  
   - 성공 시 기존 OIDC exchange와 동일하게 `user`, `tokens`, `isNewUser`를 반환합니다.

Play Console에서 **Game server**용 OAuth 2.0 클라이언트 ID를 생성하고, `auth_providers`에 `play_games` 행의 `client_id`/`client_secret`을 설정해야 합니다.

#### Sign in with Apple (provider: `apple`)

**Sign in with Apple** 로그인을 지원합니다. Apple은 `client_secret`을 정적 문자열이 아닌 **JWT(ES256)**로 전달해야 합니다.

1. **POST `/v1/auth/oidc/apple/start`**  
   - `redirectUri`: Apple Developer에서 Services ID에 등록한 Return URL.  
   - 응답의 `authorizationUrl`로 사용자를 Apple 로그인 페이지로 리다이렉트합니다.
2. 사용자가 Apple로 로그인 후, `redirect_uri`로 `code`와 `state`가 전달됩니다.
3. **POST `/v1/auth/oidc/apple/exchange`**  
   - Body: `{ "code": "...", "redirectUri": "<등록한 Return URL>", "state": "..." }`  
   - 성공 시 기존 OIDC exchange와 동일하게 `user`, `tokens`, `isNewUser`를 반환합니다.

**DB 설정**: `auth_providers`의 `apple` 행에서 `client_id`는 **Services ID**, `client_secret`은 아래 JSON 문자열로 설정합니다.

```json
{"team_id":"YOUR_TEAM_ID","key_id":"YOUR_KEY_ID","private_key":"-----BEGIN PRIVATE KEY-----\\n...\\n-----END PRIVATE KEY-----"}
```

- `team_id`: Apple Developer 팀 ID  
- `key_id`: Sign in with Apple용으로 생성한 Key ID (.p8 키)  
- `private_key`: .p8 파일 내용(PEM). JSON 내에서는 `\n`으로 줄바꿈을 이스케이프합니다.

#### Facebook Login (provider: `facebook`)

**Facebook Login** OAuth 2.0 로그인을 지원합니다.

1. **POST `/v1/auth/oidc/facebook/start`**  
   - `redirectUri`: Facebook 앱 설정에 등록한 Valid OAuth Redirect URI.  
   - 응답의 `authorizationUrl`로 사용자를 Facebook 로그인 페이지로 리다이렉트합니다.
2. 사용자가 Facebook으로 로그인 후, `redirect_uri`로 `code`와 `state`가 전달됩니다.
3. **POST `/v1/auth/oidc/facebook/exchange`**  
   - Body: `{ "code": "...", "redirectUri": "<등록한 Redirect URI>", "state": "..." }`  
   - 성공 시 기존 OIDC exchange와 동일하게 `user`, `tokens`, `isNewUser`를 반환합니다.

**DB 설정**: `auth_providers`의 `facebook` 행에서 `client_id`는 **앱 ID**, `client_secret`은 **앱 시크릿**입니다. Facebook for Developers에서 앱 생성 후 **Facebook Login** 제품을 추가하고, Valid OAuth Redirect URIs에 콜백 URL을 등록합니다. `scopes`는 기본 `email,public_profile`이며 필요 시 확장 가능합니다.

#### X (Twitter) Login (provider: `x`)

**X (Twitter)** OAuth 2.0 로그인을 지원합니다. **PKCE가 필수**입니다.

1. **POST `/v1/auth/oidc/x/start`**  
   - `redirectUri`: X Developer Portal에 등록한 Callback URL.  
   - `codeChallenge`, `codeChallengeMethod`(S256) 또는 `clientType: "native"` 등으로 PKCE 생성.  
   - 응답의 `authorizationUrl`, `state`, `codeVerifier`(서버 생성 시)를 받습니다.
2. 사용자를 `authorizationUrl`로 리다이렉트 후, 콜백에서 `code`와 `state`를 수신합니다.
3. **POST `/v1/auth/oidc/x/exchange`**  
   - Body: `{ "code": "...", "redirectUri": "<등록한 Callback URL>", "codeVerifier": "...", "state": "..." }`  
   - 성공 시 기존 OIDC exchange와 동일하게 `user`, `tokens`, `isNewUser`를 반환합니다.

**DB 설정**: `auth_providers`의 `x` 행에서 `client_id`는 **OAuth 2.0 Client ID**, `client_secret`은 **Client Secret**입니다. X Developer Portal에서 프로젝트/앱 생성 후 **User authentication settings**에서 OAuth 2.0을 활성화하고 Callback URL을 등록합니다. `pkce_required`는 1로 두고, `scopes`는 기본 `users.read tweet.read`이며 필요 시 확장 가능합니다.

#### Steam Login (provider: `steam`)

**Steam** OpenID 2.0 로그인을 지원합니다. OAuth code가 아니라 Steam이 콜백 URL로 보내는 **OpenID 응답 파라미터**를 `code`에 JSON으로 넣어 exchange에 전달합니다.

1. **POST `/v1/auth/oidc/steam/start`**  
   - `redirectUri`: Steam 로그인 후 리다이렉트될 콜백 URL(예: `https://yourapp.com/auth/steam/callback`).  
   - 응답의 `authorizationUrl`로 사용자를 Steam 로그인 페이지로 리다이렉트합니다. (내부적으로 `return_to`에 `state`가 붙습니다.)
2. 사용자가 Steam으로 로그인 후, Steam이 `redirect_uri`로 리다이렉트하며 쿼리에 `openid.mode=id_res`, `openid.claimed_id`, `openid.sig`, `openid.signed` 등 OpenID 파라미터가 포함됩니다.
3. **POST `/v1/auth/oidc/steam/exchange`**  
   - Body: `{ "code": "<OpenID 응답을 JSON 문자열로>", "redirectUri": "<start에서 사용한 redirectUri>", "state": "..." }`  
   - `code`에는 콜백에서 받은 OpenID 쿼리 파라미터를 그대로 JSON으로 직렬화한 문자열을 넣습니다. 예: `code: JSON.stringify({ "openid.mode": "id_res", "openid.claimed_id": "...", "openid.identity": "...", "openid.sig": "...", "openid.signed": "...", ... })`  
   - 성공 시 기존 exchange와 동일하게 `user`, `tokens`, `isNewUser`를 반환합니다.

**DB 설정**: `auth_providers`의 `steam` 행에서 `issuer`는 **realm**(표시용 도메인, 예: `https://yourapp.com`), `client_id`는 스키마상 필수이므로 placeholder(예: `STEAM`)로 두고, `client_secret`에 **Steam Web API Key**를 넣으면 GetPlayerSummaries로 닉네임을 조회해 프로필에 반영합니다. (선택)

#### WeChat / QQ / LINE / Kakao / Telegram

- **WeChat (provider: `wechat`)**: OAuth 2.0. `open.weixin.qq.com/connect/qrconnect` → code → `api.weixin.qq.com/sns/oauth2/access_token` → userinfo. DB: `client_id`=AppID, `client_secret`=AppSecret, `scopes`=snsapi_login.
- **QQ (provider: `qq`)**: OAuth 2.0. `graph.qq.com/oauth2.0/authorize` → code → token → oauth2.0/me(openid) → get_user_info. DB: `client_id`=APP ID, `client_secret`=APP Key.
- **LINE (provider: `line`)**: OAuth 2.0. `access.line.me/oauth2/v2.1/authorize` → code → `api.line.me/oauth2/v2.1/token` → `api.line.me/v2/profile`. DB: `client_id`=Channel ID, `client_secret`=Channel Secret.
- **Kakao (provider: `kakao`)**: OAuth 2.0. `kauth.kakao.com/oauth/authorize` → code → `kauth.kakao.com/oauth/token` → `kapi.kakao.com/v2/user/me`. DB: `client_id`=REST API 키, `client_secret`=Client Secret(선택).
- **Telegram (provider: `telegram`)**: Login Widget(코드 교환 없음). 클라이언트가 위젯에서 받은 `id`, `first_name`, `username`, `auth_date`, `hash` 등을 **code**에 JSON으로 넣어 exchange에 전달. 서버는 해시 검증 후 사용자 생성. DB: `client_id`=봇 사용자명, `client_secret`=봇 토큰. start 응답에 `serverAuthCodeFlow: true` 포함.
- **Naver (provider: `naver`)**: OAuth 2.0. `nid.naver.com/oauth2.0/authorize` → code → `nid.naver.com/oauth2.0/token` → `openapi.naver.com/v1/nid/me`. DB: `client_id`=Client ID, `client_secret`=Client Secret, `scopes`=name email profile_image.
- **VK (provider: `vk`)**: OAuth 2.0. `oauth.vk.com/authorize` → code → `oauth.vk.com/access_token` → `api.vk.com/method/users.get`. DB: `client_id`=Application ID, `client_secret`=Secure Key, `scopes`=email(선택).
- **원스토어 (provider: `one_store`)**: 서버 인증 코드 플로우. 클라이언트가 스토어 SDK에서 code를 받아 exchange로 전달. DB: `discovery_url`에 **토큰 교환 API URL** 필수, `client_id`/`client_secret` 설정. start 응답에 `serverAuthCodeFlow: true`.
- **스마일게이트 스토브 (provider: `stove`)**: 클라이언트가 Game User Access Token을 code로 전달. DB: `discovery_url`에 사용자 정보 API URL(선택, 기본 api.onstove.com), `client_id`/`client_secret`. start 응답에 `serverAuthCodeFlow: true`.
- **갤럭시 스토어 (provider: `galaxy_store`)**: 서버 인증 코드 플로우. `discovery_url`에 토큰 교환 API URL 필수. start 응답에 `serverAuthCodeFlow: true`.
- **화웨이 앱갤러리 (provider: `huawei`)**: OAuth 2.0. `oauth-login.cloud.huawei.com` authorize → token → account.cloud.huawei.com user info. DB: `client_id`=App ID, `client_secret`=App Secret.
- **샤오미 (provider: `xiaomi`)**: OAuth 2.0. `account.xiaomi.com/oauth2/authorize` → token → `open.account.xiaomi.com/user/profile`. DB: `client_id`=App ID, `client_secret`=App Secret, `scopes`=1.

---

### POST `/v1/auth/password/signup`

Email/Password 회원가입

#### Request

```json
{
  "email": "tester@example.com",
  "password": "Passw0rd!123"
}
```

#### Example

```bash
curl -X POST http://localhost:3000/v1/auth/password/signup \
  -H "Content-Type: application/json" \
  -d '{"email":"tester@example.com","password":"Passw0rd!123"}'
```

#### Response

```json
{
  "success": true,
  "user": {
    "id": "user_uuid",
    "email": "tester@example.com"
  }
}
```

---

### POST `/v1/auth/password/login`

Email/Password 로그인

#### Request

```json
{
  "email": "tester@example.com",
  "password": "Passw0rd!123",
  "deviceId": "device-a"
}
```

#### Example

```bash
curl -X POST http://localhost:3000/v1/auth/password/login \
  -H "Content-Type: application/json" \
  -d '{"email":"tester@example.com","password":"Passw0rd!123","deviceId":"device-a"}'
```

#### Response

```json
{
  "success": true,
  "user": {
    "id": "user_uuid",
    "email": "tester@example.com"
  },
  "tokens": {
    "accessToken": "jwt...",
    "expiresIn": 900,
    "refreshToken": "opaque...",
    "refreshExpiresIn": 2592000
  },
  "isNewUser": false
}
```

---

### POST `/v1/auth/otp/send`

OTP 코드 발송 요청

#### Request

```json
{
  "channel": "sms",
  "phone": "+821012345678",
  "purpose": "login"
}
```

#### Example

```bash
curl -X POST http://localhost:3000/v1/auth/otp/send \
  -H "Content-Type: application/json" \
  -d '{"channel":"sms","phone":"+821012345678","purpose":"login"}'
```

#### Response

```json
{
  "success": true,
  "expiresIn": 300
}
```

---

### POST `/v1/auth/otp/verify`

OTP 코드 검증 후 로그인 처리

#### Request

```json
{
  "phone": "+821012345678",
  "code": "123456",
  "deviceId": "device-b"
}
```

#### Response

```json
{
  "success": true,
  "user": {
    "id": "user_uuid",
    "phone": "+821012345678"
  },
  "tokens": {
    "accessToken": "jwt...",
    "expiresIn": 900,
    "refreshToken": "opaque...",
    "refreshExpiresIn": 2592000
  },
  "isNewUser": false
}
```

---

### POST `/v1/auth/token/refresh`

Refresh Token으로 Access/Refresh 재발급

#### Request

```json
{
  "refreshToken": "opaque...",
  "deviceId": "device-a"
}
```

#### Example

```bash
curl -X POST http://localhost:3000/v1/auth/token/refresh \
  -H "Content-Type: application/json" \
  -d '{"refreshToken":"<refresh_token>","deviceId":"device-a"}'
```

#### Response

```json
{
  "success": true,
  "user": {
    "id": "user_uuid",
    "email": "tester@example.com",
    "phone": null
  },
  "tokens": {
    "accessToken": "jwt...",
    "expiresIn": 900,
    "refreshToken": "opaque_new...",
    "refreshExpiresIn": 2592000
  }
}
```

#### Reuse Detected Response

```json
{
  "success": false,
  "error": {
    "code": "REFRESH_TOKEN_REUSED",
    "message": "Refresh token reuse detected. Session revoked.",
    "details": {}
  }
}
```

---

### POST `/v1/auth/logout`

Refresh Token 폐기

#### Request

```json
{
  "refreshToken": "opaque..."
}
```

#### Response

```json
{
  "success": true
}
```

---

### POST `/v1/auth/link/oidc/:provider/start`

현재 로그인 사용자에 다른 IdP를 연결하기 위한 시작 API

- 인증 필요: `Authorization: Bearer <accessToken>`

#### Request

```json
{
  "redirectUri": "https://app.example.com/auth/callback",
  "codeChallenge": "your_challenge",
  "codeChallengeMethod": "S256",
  "state": "link_state",
  "nonce": "link_nonce"
}
```

#### Example

```bash
curl -X POST http://localhost:3000/v1/auth/link/oidc/google/start \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <access_token>" \
  -d '{
    "redirectUri":"https://app.example.com/auth/callback",
    "codeChallenge":"abc123",
    "codeChallengeMethod":"S256",
    "state":"s123",
    "nonce":"n123"
  }'
```

---

### POST `/v1/auth/link/oidc/:provider/exchange`

링킹 플로우 코드 교환 후 identity 연결

- 인증 필요: `Authorization: Bearer <accessToken>`

#### Request

```json
{
  "code": "auth_code",
  "redirectUri": "https://app.example.com/auth/callback",
  "codeVerifier": "verifier",
  "state": "link_state"
}
```

#### 주요 실패 케이스

- 다른 사용자에 이미 연결된 identity면 `409 CONFLICT`

---

### DELETE `/v1/auth/identities/:identityId`

identity 연결 해제

- 인증 필요: `Authorization: Bearer <accessToken>`
- 마지막 로그인 수단 1개는 유지되어야 함

#### 성공

```json
{
  "success": true
}
```

#### 마지막 수단 삭제 시도

```json
{
  "success": false,
  "error": {
    "code": "INVALID_REQUEST",
    "message": "At least one login method must remain",
    "details": {}
  }
}
```

## 5) Rate Limit 정책

민감 엔드포인트에 rate limit이 적용되어 있습니다.

- `/password/login`
- `/password/signup`
- `/otp/send`
- `/otp/verify`
- `/token/refresh`

한도 초과 시 `429 RATE_LIMITED`가 반환됩니다.

## 6) 보안/운영 주의사항

- 운영 환경에서 `JWT_SECRET`은 반드시 강한 값으로 설정
- DB에는 refresh token 원문이 아닌 해시만 저장
- 토큰/OTP 원문을 로그에 남기지 않도록 주의
- OIDC Provider는 `auth_providers` 테이블 설정으로 확장
- Google 외 IdP 추가 시 `issuer`/`discovery_url`/`client_id`/`client_secret` 정확히 등록

