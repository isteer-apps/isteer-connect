-- iSteer Connect schema (PostgreSQL)

CREATE TABLE users (
  id              BIGSERIAL PRIMARY KEY,
  email           VARCHAR(254) NOT NULL UNIQUE,
  username        VARCHAR(30)  NOT NULL UNIQUE,
  password_hash   VARCHAR(100) NOT NULL,
  full_name       VARCHAR(80)  NOT NULL,
  designation     VARCHAR(80),
  team            VARCHAR(80),
  bio             VARCHAR(300),
  avatar_url      VARCHAR(500),
  birthday        DATE,
  joined_on       DATE,
  founder         BOOLEAN      NOT NULL DEFAULT FALSE,
  role            VARCHAR(16)  NOT NULL DEFAULT 'USER',
  status          VARCHAR(16)  NOT NULL DEFAULT 'ACTIVE',
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  last_seen_at    TIMESTAMPTZ
);
CREATE INDEX idx_users_name ON users (lower(full_name));

CREATE TABLE email_otps (
  id           BIGSERIAL PRIMARY KEY,
  email        VARCHAR(254) NOT NULL,
  purpose      VARCHAR(16)  NOT NULL,
  code_hash    VARCHAR(100) NOT NULL,
  expires_at   TIMESTAMPTZ  NOT NULL,
  attempts     INT          NOT NULL DEFAULT 0,
  consumed_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_otps_email ON email_otps (email, purpose, created_at DESC);

CREATE TABLE refresh_tokens (
  id          BIGSERIAL PRIMARY KEY,
  user_id     BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  VARCHAR(64) NOT NULL UNIQUE,
  user_agent  VARCHAR(300),
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE communities (
  id           BIGSERIAL PRIMARY KEY,
  slug         VARCHAR(70)  NOT NULL UNIQUE,
  name         VARCHAR(60)  NOT NULL,
  description  VARCHAR(300),
  color        VARCHAR(9)   NOT NULL DEFAULT '#077BB1',
  icon_url     VARCHAR(500),
  type         VARCHAR(16)  NOT NULL DEFAULT 'NORMAL',
  status       VARCHAR(16)  NOT NULL DEFAULT 'PENDING',
  created_by   BIGINT REFERENCES users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
  approved_at  TIMESTAMPTZ,
  approved_by  BIGINT REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE community_members (
  id                     BIGSERIAL PRIMARY KEY,
  community_id           BIGINT      NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  user_id                BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role                   VARCHAR(16) NOT NULL DEFAULT 'MEMBER',
  status                 VARCHAR(16) NOT NULL DEFAULT 'PENDING',
  added_by               BIGINT REFERENCES users(id) ON DELETE SET NULL,
  requested_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  approved_at            TIMESTAMPTZ,
  muted                  BOOLEAN     NOT NULL DEFAULT FALSE,
  last_read_messages_at  TIMESTAMPTZ,
  last_seen_posts_at     TIMESTAMPTZ,
  UNIQUE (community_id, user_id)
);
CREATE INDEX idx_members_user ON community_members (user_id, status);

CREATE TABLE posts (
  id            BIGSERIAL PRIMARY KEY,
  community_id  BIGINT      NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  author_id     BIGINT REFERENCES users(id) ON DELETE SET NULL,
  kind          VARCHAR(16) NOT NULL DEFAULT 'TEXT',
  title         VARCHAR(120),
  body          TEXT,
  event_at      TIMESTAMPTZ,
  event_place   VARCHAR(120),
  pinned        BOOLEAN     NOT NULL DEFAULT FALSE,
  publish_at    TIMESTAMPTZ,
  published     BOOLEAN     NOT NULL DEFAULT TRUE,
  published_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at    TIMESTAMPTZ
);
CREATE INDEX idx_posts_community ON posts (community_id, id DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_posts_scheduled ON posts (publish_at) WHERE published = FALSE AND deleted_at IS NULL;
CREATE INDEX idx_posts_event ON posts (event_at) WHERE event_at IS NOT NULL AND deleted_at IS NULL;

CREATE TABLE post_media (
  post_id     BIGINT       NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  sort_order  INT          NOT NULL,
  url         VARCHAR(500) NOT NULL,
  media_type  VARCHAR(10)  NOT NULL,
  file_name   VARCHAR(200),
  size_bytes  BIGINT,
  PRIMARY KEY (post_id, sort_order)
);

CREATE TABLE post_reactions (
  id          BIGSERIAL PRIMARY KEY,
  post_id     BIGINT      NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id     BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type        VARCHAR(16) NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (post_id, user_id)
);

CREATE TABLE event_rsvps (
  id          BIGSERIAL PRIMARY KEY,
  post_id     BIGINT      NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id     BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  going       BOOLEAN     NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (post_id, user_id)
);

CREATE TABLE messages (
  id              BIGSERIAL PRIMARY KEY,
  community_id    BIGINT      NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  author_id       BIGINT REFERENCES users(id) ON DELETE SET NULL,
  thread_post_id  BIGINT REFERENCES posts(id) ON DELETE CASCADE,
  body            TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at      TIMESTAMPTZ
);
CREATE INDEX idx_messages_chat ON messages (community_id, id DESC) WHERE thread_post_id IS NULL;
CREATE INDEX idx_messages_thread ON messages (thread_post_id, id);

CREATE TABLE message_media (
  message_id  BIGINT       NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  sort_order  INT          NOT NULL,
  url         VARCHAR(500) NOT NULL,
  media_type  VARCHAR(10)  NOT NULL,
  file_name   VARCHAR(200),
  size_bytes  BIGINT,
  PRIMARY KEY (message_id, sort_order)
);

CREATE TABLE stories (
  id            BIGSERIAL PRIMARY KEY,
  author_id     BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  community_id  BIGINT REFERENCES communities(id) ON DELETE SET NULL,
  media_url     VARCHAR(500),
  media_type    VARCHAR(10) NOT NULL,
  text          VARCHAR(300),
  bg_color      VARCHAR(9),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at    TIMESTAMPTZ NOT NULL,
  deleted_at    TIMESTAMPTZ
);
CREATE INDEX idx_stories_active ON stories (expires_at) WHERE deleted_at IS NULL;
CREATE INDEX idx_stories_author ON stories (author_id, created_at DESC);

CREATE TABLE story_views (
  id         BIGSERIAL PRIMARY KEY,
  story_id   BIGINT      NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  viewer_id  BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  viewed_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (story_id, viewer_id)
);

CREATE TABLE direct_messages (
  id            BIGSERIAL PRIMARY KEY,
  sender_id     BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id  BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  story_id      BIGINT REFERENCES stories(id) ON DELETE SET NULL,
  body          TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at       TIMESTAMPTZ
);
CREATE INDEX idx_dm_pair ON direct_messages (sender_id, recipient_id, id DESC);
CREATE INDEX idx_dm_recipient_unread ON direct_messages (recipient_id) WHERE read_at IS NULL;

CREATE TABLE dm_media (
  dm_id       BIGINT       NOT NULL REFERENCES direct_messages(id) ON DELETE CASCADE,
  sort_order  INT          NOT NULL,
  url         VARCHAR(500) NOT NULL,
  media_type  VARCHAR(10)  NOT NULL,
  file_name   VARCHAR(200),
  size_bytes  BIGINT,
  PRIMARY KEY (dm_id, sort_order)
);

CREATE TABLE notifications (
  id          BIGSERIAL PRIMARY KEY,
  user_id     BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_id    BIGINT REFERENCES users(id) ON DELETE SET NULL,
  type        VARCHAR(24)  NOT NULL,
  title       VARCHAR(160) NOT NULL,
  body        VARCHAR(300),
  link        VARCHAR(300),
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  read_at     TIMESTAMPTZ
);
CREATE INDEX idx_notifications_user ON notifications (user_id, id DESC);

CREATE TABLE push_subscriptions (
  id          BIGSERIAL PRIMARY KEY,
  user_id     BIGINT        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint    VARCHAR(1000) NOT NULL UNIQUE,
  p256dh      VARCHAR(200)  NOT NULL,
  auth        VARCHAR(100)  NOT NULL,
  user_agent  VARCHAR(300),
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX idx_push_user ON push_subscriptions (user_id);

CREATE TABLE reports (
  id           BIGSERIAL PRIMARY KEY,
  post_id      BIGINT       NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  reporter_id  BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason       VARCHAR(500) NOT NULL,
  status       VARCHAR(16)  NOT NULL DEFAULT 'OPEN',
  action       VARCHAR(16),
  resolved_by  BIGINT REFERENCES users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
  resolved_at  TIMESTAMPTZ
);

CREATE TABLE celebration_log (
  user_id   BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind      VARCHAR(16) NOT NULL,
  on_date   DATE        NOT NULL,
  PRIMARY KEY (user_id, kind, on_date)
);
