-- 기존 DB: auth_providers.protocol에 steam 추가
ALTER TABLE auth_providers
  MODIFY COLUMN protocol ENUM('oidc','oauth2','saml','play_games','apple','facebook','x','steam') NOT NULL DEFAULT 'oidc';
