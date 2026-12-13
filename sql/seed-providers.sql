-- =============================================================================
-- 지원 IdP 전체 시드 (lib/auth/providers/index.js 와 동기화)
-- provider_key 목록: google, play_games, apple, facebook, x, steam, wechat, qq,
--                   line, kakao, telegram, naver, vk, one_store, stove,
--                   galaxy_store, huawei, xiaomi (총 18개)
-- 스키마 적용 및 마이그레이션(001~008) 적용 후 실행. client_id/secret은 실제 값으로 교체.
-- =============================================================================

INSERT INTO auth_providers (provider_key, protocol, issuer, discovery_url, client_id, client_secret, scopes, enabled, button_visible, display_name, token_auth_method, pkce_required)
VALUES ('google', 'oidc', 'https://accounts.google.com', 'https://accounts.google.com/.well-known/openid-configuration', 'YOUR_GOOGLE_CLIENT_ID', 'YOUR_GOOGLE_CLIENT_SECRET', 'openid email profile', 1, 1, 'Google', 'client_secret_post', 1)
ON DUPLICATE KEY UPDATE protocol=VALUES(protocol), issuer=VALUES(issuer), discovery_url=VALUES(discovery_url), client_id=VALUES(client_id), client_secret=VALUES(client_secret), scopes=VALUES(scopes), display_name=VALUES(display_name), token_auth_method=VALUES(token_auth_method), pkce_required=VALUES(pkce_required), updated_at=NOW(3);

INSERT INTO auth_providers (provider_key, protocol, issuer, discovery_url, client_id, client_secret, scopes, enabled, button_visible, display_name, token_auth_method, pkce_required)
VALUES ('play_games', 'play_games', NULL, NULL, 'YOUR_PLAY_GAMES_CLIENT_ID.apps.googleusercontent.com', 'YOUR_PLAY_GAMES_CLIENT_SECRET', 'https://www.googleapis.com/auth/games', 1, 1, 'Play Games', 'client_secret_post', 0)
ON DUPLICATE KEY UPDATE protocol=VALUES(protocol), client_id=VALUES(client_id), client_secret=VALUES(client_secret), scopes=VALUES(scopes), display_name=VALUES(display_name), updated_at=NOW(3);

INSERT INTO auth_providers (provider_key, protocol, issuer, discovery_url, client_id, client_secret, scopes, enabled, button_visible, display_name, token_auth_method, pkce_required)
VALUES ('apple', 'apple', 'https://appleid.apple.com', NULL, 'YOUR_APPLE_SERVICES_ID', '{"team_id":"YOUR_TEAM_ID","key_id":"YOUR_KEY_ID","private_key":"-----BEGIN PRIVATE KEY-----\\nYOUR_P8_CONTENT\\n-----END PRIVATE KEY-----"}', 'openid email name', 1, 1, 'Apple', 'client_secret_post', 1)
ON DUPLICATE KEY UPDATE protocol=VALUES(protocol), issuer=VALUES(issuer), client_id=VALUES(client_id), client_secret=VALUES(client_secret), scopes=VALUES(scopes), display_name=VALUES(display_name), pkce_required=VALUES(pkce_required), updated_at=NOW(3);

INSERT INTO auth_providers (provider_key, protocol, issuer, discovery_url, client_id, client_secret, scopes, enabled, button_visible, display_name, token_auth_method, pkce_required)
VALUES ('facebook', 'facebook', NULL, NULL, 'YOUR_FACEBOOK_APP_ID', 'YOUR_FACEBOOK_APP_SECRET', 'email,public_profile', 1, 1, 'Facebook', 'client_secret_post', 0)
ON DUPLICATE KEY UPDATE protocol=VALUES(protocol), client_id=VALUES(client_id), client_secret=VALUES(client_secret), scopes=VALUES(scopes), display_name=VALUES(display_name), updated_at=NOW(3);

INSERT INTO auth_providers (provider_key, protocol, issuer, discovery_url, client_id, client_secret, scopes, enabled, button_visible, display_name, token_auth_method, pkce_required)
VALUES ('x', 'x', NULL, NULL, 'YOUR_X_CLIENT_ID', 'YOUR_X_CLIENT_SECRET', 'users.read tweet.read', 1, 1, 'X', 'client_secret_basic', 1)
ON DUPLICATE KEY UPDATE protocol=VALUES(protocol), client_id=VALUES(client_id), client_secret=VALUES(client_secret), scopes=VALUES(scopes), display_name=VALUES(display_name), token_auth_method=VALUES(token_auth_method), pkce_required=VALUES(pkce_required), updated_at=NOW(3);

INSERT INTO auth_providers (provider_key, protocol, issuer, discovery_url, client_id, client_secret, scopes, enabled, button_visible, display_name, token_auth_method, pkce_required)
VALUES ('steam', 'steam', 'https://yourapp.com', NULL, 'STEAM', 'YOUR_STEAM_WEB_API_KEY', '', 1, 1, 'Steam', 'client_secret_post', 0)
ON DUPLICATE KEY UPDATE protocol=VALUES(protocol), issuer=VALUES(issuer), client_id=VALUES(client_id), client_secret=VALUES(client_secret), display_name=VALUES(display_name), updated_at=NOW(3);

INSERT INTO auth_providers (provider_key, protocol, issuer, discovery_url, client_id, client_secret, scopes, enabled, button_visible, display_name, token_auth_method, pkce_required)
VALUES ('wechat', 'wechat', NULL, NULL, 'YOUR_WECHAT_APPID', 'YOUR_WECHAT_SECRET', 'snsapi_login', 1, 1, 'WeChat', 'client_secret_post', 0)
ON DUPLICATE KEY UPDATE protocol=VALUES(protocol), client_id=VALUES(client_id), client_secret=VALUES(client_secret), scopes=VALUES(scopes), display_name=VALUES(display_name), updated_at=NOW(3);

INSERT INTO auth_providers (provider_key, protocol, issuer, discovery_url, client_id, client_secret, scopes, enabled, button_visible, display_name, token_auth_method, pkce_required)
VALUES ('qq', 'qq', NULL, NULL, 'YOUR_QQ_APP_ID', 'YOUR_QQ_APP_KEY', 'get_user_info', 1, 1, 'QQ', 'client_secret_post', 0)
ON DUPLICATE KEY UPDATE protocol=VALUES(protocol), client_id=VALUES(client_id), client_secret=VALUES(client_secret), scopes=VALUES(scopes), display_name=VALUES(display_name), updated_at=NOW(3);

INSERT INTO auth_providers (provider_key, protocol, issuer, discovery_url, client_id, client_secret, scopes, enabled, button_visible, display_name, token_auth_method, pkce_required)
VALUES ('line', 'line', NULL, NULL, 'YOUR_LINE_CHANNEL_ID', 'YOUR_LINE_CHANNEL_SECRET', 'profile openid', 1, 1, 'LINE', 'client_secret_post', 0)
ON DUPLICATE KEY UPDATE protocol=VALUES(protocol), client_id=VALUES(client_id), client_secret=VALUES(client_secret), scopes=VALUES(scopes), display_name=VALUES(display_name), updated_at=NOW(3);

INSERT INTO auth_providers (provider_key, protocol, issuer, discovery_url, client_id, client_secret, scopes, enabled, button_visible, display_name, token_auth_method, pkce_required)
VALUES ('kakao', 'kakao', NULL, NULL, 'YOUR_KAKAO_REST_API_KEY', 'YOUR_KAKAO_CLIENT_SECRET', 'profile_nickname account_email', 1, 1, 'Kakao', 'client_secret_post', 0)
ON DUPLICATE KEY UPDATE protocol=VALUES(protocol), client_id=VALUES(client_id), client_secret=VALUES(client_secret), scopes=VALUES(scopes), display_name=VALUES(display_name), updated_at=NOW(3);

INSERT INTO auth_providers (provider_key, protocol, issuer, discovery_url, client_id, client_secret, scopes, enabled, button_visible, display_name, token_auth_method, pkce_required)
VALUES ('telegram', 'telegram', NULL, NULL, 'YourBot', 'YOUR_TELEGRAM_BOT_TOKEN', '', 1, 1, 'Telegram', 'client_secret_post', 0)
ON DUPLICATE KEY UPDATE protocol=VALUES(protocol), client_id=VALUES(client_id), client_secret=VALUES(client_secret), display_name=VALUES(display_name), updated_at=NOW(3);

INSERT INTO auth_providers (provider_key, protocol, issuer, discovery_url, client_id, client_secret, scopes, enabled, button_visible, display_name, token_auth_method, pkce_required)
VALUES ('naver', 'naver', NULL, NULL, 'YOUR_NAVER_CLIENT_ID', 'YOUR_NAVER_CLIENT_SECRET', 'name email profile_image', 1, 1, 'Naver', 'client_secret_post', 0)
ON DUPLICATE KEY UPDATE protocol=VALUES(protocol), client_id=VALUES(client_id), client_secret=VALUES(client_secret), scopes=VALUES(scopes), display_name=VALUES(display_name), updated_at=NOW(3);

INSERT INTO auth_providers (provider_key, protocol, issuer, discovery_url, client_id, client_secret, scopes, enabled, button_visible, display_name, token_auth_method, pkce_required)
VALUES ('vk', 'vk', NULL, NULL, 'YOUR_VK_APP_ID', 'YOUR_VK_SECRET_KEY', 'email', 1, 1, 'VK', 'client_secret_post', 0)
ON DUPLICATE KEY UPDATE protocol=VALUES(protocol), client_id=VALUES(client_id), client_secret=VALUES(client_secret), scopes=VALUES(scopes), display_name=VALUES(display_name), updated_at=NOW(3);

INSERT INTO auth_providers (provider_key, protocol, issuer, discovery_url, client_id, client_secret, scopes, enabled, button_visible, display_name, token_auth_method, pkce_required)
VALUES ('one_store', 'one_store', NULL, NULL, 'YOUR_ONESTORE_CLIENT_ID', 'YOUR_ONESTORE_CLIENT_SECRET', '', 1, 1, 'One Store', 'client_secret_post', 0)
ON DUPLICATE KEY UPDATE protocol=VALUES(protocol), discovery_url=VALUES(discovery_url), client_id=VALUES(client_id), client_secret=VALUES(client_secret), display_name=VALUES(display_name), updated_at=NOW(3);

INSERT INTO auth_providers (provider_key, protocol, issuer, discovery_url, client_id, client_secret, scopes, enabled, button_visible, display_name, token_auth_method, pkce_required)
VALUES ('stove', 'stove', NULL, 'https://api.onstove.com/auth/v5/user', 'YOUR_STOVE_SERVICE_ID', 'YOUR_STOVE_SECRET', '', 1, 1, 'Stove', 'client_secret_post', 0)
ON DUPLICATE KEY UPDATE protocol=VALUES(protocol), discovery_url=VALUES(discovery_url), client_id=VALUES(client_id), client_secret=VALUES(client_secret), display_name=VALUES(display_name), updated_at=NOW(3);

INSERT INTO auth_providers (provider_key, protocol, issuer, discovery_url, client_id, client_secret, scopes, enabled, button_visible, display_name, token_auth_method, pkce_required)
VALUES ('galaxy_store', 'galaxy_store', NULL, NULL, 'YOUR_SAMSUNG_CLIENT_ID', 'YOUR_SAMSUNG_CLIENT_SECRET', '', 1, 1, 'Galaxy Store', 'client_secret_post', 0)
ON DUPLICATE KEY UPDATE protocol=VALUES(protocol), discovery_url=VALUES(discovery_url), client_id=VALUES(client_id), client_secret=VALUES(client_secret), display_name=VALUES(display_name), updated_at=NOW(3);

INSERT INTO auth_providers (provider_key, protocol, issuer, discovery_url, client_id, client_secret, scopes, enabled, button_visible, display_name, token_auth_method, pkce_required)
VALUES ('huawei', 'huawei', NULL, NULL, 'YOUR_HUAWEI_APP_ID', 'YOUR_HUAWEI_CLIENT_SECRET', 'openid profile', 1, 1, 'Huawei', 'client_secret_post', 0)
ON DUPLICATE KEY UPDATE protocol=VALUES(protocol), client_id=VALUES(client_id), client_secret=VALUES(client_secret), scopes=VALUES(scopes), display_name=VALUES(display_name), updated_at=NOW(3);

INSERT INTO auth_providers (provider_key, protocol, issuer, discovery_url, client_id, client_secret, scopes, enabled, button_visible, display_name, token_auth_method, pkce_required)
VALUES ('xiaomi', 'xiaomi', NULL, NULL, 'YOUR_XIAOMI_APP_ID', 'YOUR_XIAOMI_APP_SECRET', '1', 1, 1, 'Xiaomi', 'client_secret_post', 0)
ON DUPLICATE KEY UPDATE protocol=VALUES(protocol), client_id=VALUES(client_id), client_secret=VALUES(client_secret), scopes=VALUES(scopes), display_name=VALUES(display_name), updated_at=NOW(3);
