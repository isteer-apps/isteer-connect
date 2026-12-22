-- v2.1: Instagram-style inbox — delivery ticks and message likes for direct messages.
ALTER TABLE direct_messages ADD COLUMN delivered_at TIMESTAMPTZ;
-- Anything already read was obviously delivered.
UPDATE direct_messages SET delivered_at = read_at WHERE read_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_dm_undelivered ON direct_messages (recipient_id) WHERE delivered_at IS NULL;

CREATE TABLE dm_likes (
  dm_id      BIGINT      NOT NULL REFERENCES direct_messages(id) ON DELETE CASCADE,
  user_id    BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (dm_id, user_id)
);
