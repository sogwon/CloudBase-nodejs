# IdP 등록 가이드

각 로그인 제공자(IdP)를 사용하려면 해당 플랫폼 개발자 사이트에서 앱을 등록하고, 발급받은 정보를 DB `auth_providers` 테이블에 넣어야 합니다. 이 문서는 **18개 지원 IdP**별 등록 절차와 DB 설정 방법을 정리합니다.

---

## 공통 사항

- **콜백 URL(Redirect URI)**: 대부분의 IdP에서 **정확한 URL**을 등록해야 합니다. 예: `https://yourapp.com/auth/callback` 또는 `http://localhost:3000/auth/callback`
- **DB 반영**: 시드로 행이 이미 있다면 `client_id`, `client_secret` 등만 실제 값으로 UPDATE하면 됩니다.
- **보안**: `client_secret`은 서버에만 두고, 클라이언트·저장소에 노출되지 않도록 합니다.

---

## 1. Google (OIDC)

| 항목 | 값 |
|------|-----|
| 개발자 콘솔 | https://console.cloud.google.com/ |
| provider_key | `google` |
| protocol | `oidc` |

### 등록 절차

1. [Google Cloud Console](https://console.cloud.google.com/) 접속 → 프로젝트 선택 또는 생성.
2. **API 및 서비스** → **사용자 인증 정보** → **사용자 인증 정보 만들기** → **OAuth 2.0 클라이언트 ID**.
3. 애플리케이션 유형: **웹 애플리케이션** (또는 필요한 유형).
4. **승인된 리디렉션 URI**에 콜백 URL 추가 (예: `https://yourapp.com/auth/google/callback`).
5. **클라이언트 ID**와 **클라이언트 보안 비밀** 복사.

### DB 설정

- `client_id`: 클라이언트 ID
- `client_secret`: 클라이언트 보안 비밀
- `discovery_url`: `https://accounts.google.com/.well-known/openid-configuration` (시드 기본값 유지)
- `scopes`: `openid email profile` (필요 시 추가)

---

## 2. Google Play Games

| 항목 | 값 |
|------|-----|
| 개발자 콘솔 | https://play.google.com/console (Google Play Console) |
| provider_key | `play_games` |
| protocol | `play_games` |

### 등록 절차

1. [Google Play Console](https://play.google.com/console)에서 앱(게임) 선택.
2. **설정** → **API 액세스**에서 **게임 서버**용 OAuth 2.0 클라이언트 생성/연결.
3. Google Cloud Console에서 해당 프로젝트의 **사용자 인증 정보**에서 **웹 클라이언트** 또는 게임 서버용 클라이언트의 **클라이언트 ID** / **클라이언트 보안 비밀** 확인.
4. Play Games 서비스에서 **Server auth code** 플로우 사용 시, Redirect URI는 Play Console/Cloud Console에 등록한 값과 동일하게 사용 (예: `https://localhost`).

### DB 설정

- `client_id`: 게임 서버용 OAuth 클라이언트 ID (예: `xxx.apps.googleusercontent.com`)
- `client_secret`: 해당 클라이언트 보안 비밀
- `scopes`: `https://www.googleapis.com/auth/games`
- 클라이언트는 Play Games SDK로 **server auth code**를 받아 `POST /v1/auth/oidc/play_games/exchange`로 전달.

---

## 3. Sign in with Apple

| 항목 | 값 |
|------|-----|
| 개발자 사이트 | https://developer.apple.com/ |
| provider_key | `apple` |
| protocol | `apple` |

### 등록 절차

1. [Apple Developer](https://developer.apple.com/) 로그인 → **Certificates, Identifiers & Profiles**.
2. **Identifiers**에서 **App ID**에 “Sign in with Apple” 활성화.
3. **Services IDs**에서 새 Services ID 생성 (예: `com.yourapp.signin`) → **Sign in with Apple** 활성화, **Return URLs**에 콜백 URL 등록.
4. **Keys**에서 **Sign in with Apple**용 키 생성 → Key ID 확인, `.p8` 파일 다운로드 (1회만 가능).
5. **Membership**에서 **Team ID** 확인.

### DB 설정

- `client_id`: Services ID (예: `com.yourapp.signin`)
- `client_secret`: 아래 JSON 문자열 (한 줄).
  ```json
  {"team_id":"YOUR_TEAM_ID","key_id":"YOUR_KEY_ID","private_key":"-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"}
  ```
  - `team_id`: Team ID  
  - `key_id`: 키의 Key ID  
  - `private_key`: `.p8` 파일 내용. DB/JSON에서는 줄바꿈을 `\n`으로 이스케이프.
- `scopes`: `openid email name`

---

## 4. Facebook Login

| 항목 | 값 |
|------|-----|
| 개발자 사이트 | https://developers.facebook.com/ |
| provider_key | `facebook` |
| protocol | `facebook` |

### 등록 절차

1. [Facebook for Developers](https://developers.facebook.com/) → **내 앱** → 앱 생성 또는 선택.
2. **Facebook Login** 제품 추가 → **설정** → **기본 설정**.
3. **유효한 OAuth 리디렉션 URI**에 콜백 URL 추가 (예: `https://yourapp.com/auth/facebook/callback`).
4. **앱 ID**와 **앱 시크릿** 확인 (앱 설정 → 기본).

### DB 설정

- `client_id`: 앱 ID
- `client_secret`: 앱 시크릿
- `scopes`: `email,public_profile` (필요 시 추가)

---

## 5. X (Twitter)

| 항목 | 값 |
|------|-----|
| 개발자 포털 | https://developer.x.com/ |
| provider_key | `x` |
| protocol | `x` |

### 등록 절차

1. [X Developer Portal](https://developer.x.com/) → 프로젝트/앱 생성.
2. **User authentication settings**에서 **Set up** → OAuth 2.0 활성화.
3. **Callback URI / Redirect URL**에 콜백 URL 등록.
4. **Client ID**와 **Client Secret** 발급·확인.
5. PKCE 사용 필수.

### DB 설정

- `client_id`: OAuth 2.0 Client ID
- `client_secret`: Client Secret
- `scopes`: `users.read tweet.read` (필요 시 추가)
- `pkce_required`: 1

---

## 6. Steam

| 항목 | 값 |
|------|-----|
| 문서 | https://steamcommunity.com/openid/login |
| provider_key | `steam` |
| protocol | `steam` |

### 등록 절차

1. Steam은 앱별 “등록”이 없고, **OpenID 2.0**으로 로그인만 제공.
2. **realm**: 사용자에게 표시할 사이트 도메인 (예: `https://yourapp.com`).
3. (선택) [Steam Web API Key](https://steamcommunity.com/dev/apikey) 발급 → 닉네임 등 프로필 조회용.

### DB 설정

- `issuer`: realm (예: `https://yourapp.com`)
- `client_id`: 스키마상 필수이므로 placeholder(예: `STEAM`) 유지.
- `client_secret`: (선택) Steam Web API Key → 있으면 GetPlayerSummaries로 닉네임 조회.
- 클라이언트: Steam OpenID 리다이렉트 후 받은 쿼리 파라미터를 JSON으로 직렬화해 `code`에 넣고 `POST /v1/auth/oidc/steam/exchange` 호출.

---

## 7. WeChat (微信)

| 항목 | 값 |
|------|-----|
| 개발자 플랫폼 | https://open.weixin.qq.com/ (위챗 오픈 플랫폼) |
| provider_key | `wechat` |
| protocol | `wechat` |

### 등록 절차

1. 위챗 오픈 플랫폼에 개발자 계정 등록.
2. **网站应用**(웹 앱) 생성 → **微信登录** 승인.
3. **AppID**와 **AppSecret** 확인.
4. **授权回调域**에 콜백 도메인 등록 (전체 URL이 아닌 도메인).

### DB 설정

- `client_id`: AppID
- `client_secret`: AppSecret
- `scopes`: `snsapi_login`

---

## 8. QQ Connect

| 항목 | 값 |
|------|-----|
| 개발자 사이트 | https://connect.qq.com/ |
| provider_key | `qq` |
| protocol | `qq` |

### 등록 절차

1. [QQ互联](https://connect.qq.com/) 로그인 → **应用管理** → **创建应用** (网站应用).
2. 앱 정보 입력, **回调地址**에 콜백 URL 등록.
3. 심사 통과 후 **APP ID**와 **APP Key** 확인.

### DB 설정

- `client_id`: APP ID
- `client_secret`: APP Key
- `scopes`: `get_user_info`

---

## 9. LINE Login

| 항목 | 값 |
|------|-----|
| 개발자 콘솔 | https://developers.line.biz/ |
| provider_key | `line` |
| protocol | `line` |

### 등록 절차

1. [LINE Developers](https://developers.line.biz/) → **Provider** 생성 후 **Channel** (LINE Login) 생성.
2. **Callback URL**에 콜백 URL 등록 (예: `https://yourapp.com/auth/line/callback`).
3. **Channel ID**와 **Channel secret** 확인.

### DB 설정

- `client_id`: Channel ID
- `client_secret`: Channel secret
- `scopes`: `profile openid` (필요 시 `email` 등 추가)

---

## 10. Kakao (카카오)

| 항목 | 값 |
|------|-----|
| 개발자 사이트 | https://developers.kakao.com/ |
| provider_key | `kakao` |
| protocol | `kakao` |

### 등록 절차

1. [Kakao Developers](https://developers.kakao.com/) → **내 애플리케이션** → 앱 추가.
2. **카카오 로그인** 활성화 → **Redirect URI**에 콜백 URL 등록.
3. **앱 키**에서 **REST API 키** 확인.
4. (선택) **카카오 로그인** → **동의항목**에서 이메일·프로필 등 설정. **Client Secret**은 **보안** 메뉴에서 생성 가능.

### DB 설정

- `client_id`: REST API 키
- `client_secret`: (선택) Client Secret
- `scopes`: `profile_nickname account_email` (필요에 맞게 조정)

---

## 11. Telegram Login Widget

| 항목 | 값 |
|------|-----|
| 봇 생성 | https://t.me/BotFather |
| provider_key | `telegram` |
| protocol | `telegram` |

### 등록 절차

1. [@BotFather](https://t.me/BotFather)에서 `/newbot`으로 봇 생성.
2. **Bot Token** 수신 (예: `123456:ABC-DEF...`).
3. `/setdomain`으로 로그인 위젯을 사용할 도메인 설정 (예: `yourapp.com`).
4. 웹에 [Telegram Login Widget](https://core.telegram.org/widgets/login) 삽입, 봇 사용자명 지정.

### DB 설정

- `client_id`: 봇 사용자명 (예: `YourBot`, @ 제외 가능)
- `client_secret`: Bot Token
- 클라이언트: 위젯 콜백에서 받은 `id`, `first_name`, `username`, `auth_date`, `hash` 등을 JSON으로 직렬화해 `code`에 넣고 `POST /v1/auth/oidc/telegram/exchange` 호출.

---

## 12. Naver (네이버)

| 항목 | 값 |
|------|-----|
| 개발자 센터 | https://developers.naver.com/ |
| provider_key | `naver` |
| protocol | `naver` |

### 등록 절차

1. [NAVER Developers](https://developers.naver.com/) → **Application** → **애플리케이션 등록**.
2. **사용 API**: **네이버 로그인** 선택.
3. **Callback URL**에 콜백 URL 등록 (PC·모바일 각각 가능).
4. **Client ID**와 **Client Secret** 확인.
5. (운영) 검수 신청 후 승인 필요.

### DB 설정

- `client_id`: Client ID
- `client_secret`: Client Secret
- `scopes`: `name email profile_image`

---

## 13. VK (VKontakte)

| 항목 | 값 |
|------|-----|
| 개발자 사이트 | https://dev.vk.com/ |
| provider_key | `vk` |
| protocol | `vk` |

### 등록 절차

1. [VK ID](https://id.vk.com/) / [VK 개발자](https://dev.vk.com/)에서 앱 생성.
2. **Настройки**에서 **Redirect URI**에 콜백 URL 등록.
3. **Application ID**와 **Secure key** 확인.

### DB 설정

- `client_id`: Application ID
- `client_secret`: Secure key
- `scopes`: `email` (필요 시 추가)

---

## 14. One Store (원스토어)

| 항목 | 값 |
|------|-----|
| 개발자 센터 | https://onestore.dev/ (원스토어 개발자) |
| provider_key | `one_store` |
| protocol | `one_store` |

### 등록 절차

1. 원스토어 개발자 센터에서 앱 등록, **In-App** 정보에서 **In-App API 관리** 등 설정.
2. OAuth 인증 정보(**Client ID**, **Client Secret**) 발급.
3. 토큰 교환(회원 인증)용 **API URL**을 개발자 문서에서 확인 (웹 결제/회원 인증 규격 참고).

### DB 설정

- `client_id`: Client ID
- `client_secret`: Client Secret
- `discovery_url`: **토큰 교환 API 전체 URL** (원스토어 문서의 회원 인증/토큰 엔드포인트)
- 클라이언트: 스토어에서 받은 인증 코드를 `POST /v1/auth/oidc/one_store/exchange`의 `code`로 전달.

---

## 15. Smilegate Stove (스토브)

| 항목 | 값 |
|------|-----|
| 스튜디오 문서 | https://studiodocs.onstove.com/ |
| provider_key | `stove` |
| protocol | `stove` |

### 등록 절차

1. Stove 스튜디오 문서에서 **로그인 연동**·**Game User Access Token** 발급/검증 방법 확인.
2. 서비스 등록 후 **game_no**, **client_id**, **client_secret** 등 발급.
3. (선택) 사용자 정보 API URL 확인 (기본: `https://api.onstove.com/auth/v5/user`).

### DB 설정

- `client_id`: 서비스 ID (game_no 또는 문서상 식별자)
- `client_secret`: 시크릿
- `discovery_url`: (선택) 사용자 정보 API URL. 미설정 시 `https://api.onstove.com/auth/v5/user` 사용.
- 클라이언트: **Game User Access Token**을 `code`에 넣고 `POST /v1/auth/oidc/stove/exchange` 호출.

---

## 16. Galaxy Store (갤럭시 스토어 / Samsung Account)

| 항목 | 값 |
|------|-----|
| 개발자 사이트 | https://developer.samsung.com/ (Samsung Account / Knox 등) |
| provider_key | `galaxy_store` |
| protocol | `galaxy_store` |

### 등록 절차

1. Samsung Developer에서 **Samsung Account** 또는 **Galaxy Store** 연동 문서 확인.
2. 앱 등록 후 **Client ID**·**Client Secret** 및 **토큰 교환 URL** 확인 (문서/콘솔 기준).
3. Redirect URI 등록.

### DB 설정

- `client_id`: Client ID
- `client_secret`: Client Secret
- `discovery_url`: **토큰 교환 API 전체 URL** (문서에 명시된 token endpoint)
- 클라이언트: 인증 코드를 `POST /v1/auth/oidc/galaxy_store/exchange`의 `code`로 전달.

---

## 17. Huawei AppGallery (화웨이 앱갤러리 / HUAWEI ID)

| 항목 | 값 |
|------|-----|
| 개발자 사이트 | https://developer.huawei.com/ |
| provider_key | `huawei` |
| protocol | `huawei` |

### 등록 절차

1. [HUAWEI Developers](https://developer.huawei.com/) → **AppGallery Connect**에서 앱 생성.
2. **프로젝트 설정** → **API 관리**에서 **Account Kit** 활성화.
3. **agconnect-services.json** 다운로드 또는 설정에서 **App ID**·**Client Secret** 확인.
4. OAuth 리다이렉트 URI 등록 (문서 기준).

### DB 설정

- `client_id`: App ID
- `client_secret`: Client Secret (Client secret key)
- `scopes`: `openid profile` (필요 시 `email` 등)

---

## 18. Xiaomi (샤오미 / Mi Account)

| 항목 | 값 |
|------|-----|
| 개발자 사이트 | https://dev.mi.com/ |
| provider_key | `xiaomi` |
| protocol | `xiaomi` |

### 등록 절차

1. [Mi Dev](https://dev.mi.com/) 로그인 → **开放平台** → 앱 등록.
2. **OAuth 2.0** 설정에서 **Redirect URI** 등록.
3. **App ID**와 **App Secret** 확인.
4. (선택) scope `1`은 기본 프로필 등.

### DB 설정

- `client_id`: App ID
- `client_secret`: App Secret
- `scopes`: `1` (기본, 문서 기준 추가 scope 가능)

---

## DB 반영 요약

| provider_key | client_id | client_secret | discovery_url 등 |
|--------------|-----------|---------------|------------------|
| google | OAuth 클라이언트 ID | 클라이언트 보안 비밀 | (시드 기본값 유지) |
| play_games | 게임 서버용 클라이언트 ID | 보안 비밀 | - |
| apple | Services ID | JSON(team_id, key_id, private_key) | - |
| facebook | 앱 ID | 앱 시크릿 | - |
| x | OAuth Client ID | Client Secret | - |
| steam | placeholder(STEAM) | (선택) Steam Web API Key | - |
| wechat | AppID | AppSecret | - |
| qq | APP ID | APP Key | - |
| line | Channel ID | Channel secret | - |
| kakao | REST API 키 | (선택) Client Secret | - |
| telegram | 봇 사용자명 | Bot Token | - |
| naver | Client ID | Client Secret | - |
| vk | Application ID | Secure key | - |
| one_store | Client ID | Client Secret | 토큰 API URL |
| stove | 서비스 ID | 시크릿 | (선택) 사용자 API URL |
| galaxy_store | Client ID | Client Secret | 토큰 API URL |
| huawei | App ID | Client Secret | - |
| xiaomi | App ID | App Secret | - |

시드 적용 후 아래처럼 필요한 행만 UPDATE하면 됩니다.

```sql
UPDATE auth_providers
SET client_id = '실제값', client_secret = '실제값', discovery_url = '필요시 URL'
WHERE provider_key = 'google';
```

---

## 참고

- API 호출 흐름은 [API_GUIDE.md](./API_GUIDE.md) 참고.
- OIDC 공통: `POST /v1/auth/oidc/:provider/start` → 리다이렉트 → 콜백에서 code 수신 → `POST /v1/auth/oidc/:provider/exchange`.
- Play Games, Telegram, One Store, Stove, Galaxy Store는 **serverAuthCodeFlow** 형태로, 클라이언트가 코드/토큰을 받아 exchange로 전달합니다.
