-- 기존 DB: auth_providers.protocol에 one_store, stove, galaxy_store, huawei, xiaomi 추가
ALTER TABLE auth_providers
  MODIFY COLUMN protocol ENUM('oidc','oauth2','saml','play_games','apple','facebook','x','steam','wechat','qq','line','kakao','telegram','naver','vk','one_store','stove','galaxy_store','huawei','xiaomi') NOT NULL DEFAULT 'oidc';
