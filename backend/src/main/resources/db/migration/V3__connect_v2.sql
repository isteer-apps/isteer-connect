-- iSteer Connect v2.0
-- Admins can hide a community (invisible to everyone except iSteer admins, nothing is deleted).
ALTER TABLE communities ADD COLUMN hidden BOOLEAN NOT NULL DEFAULT FALSE;

-- Story likes (a red heart that stays red), stored on the view record.
ALTER TABLE story_views ADD COLUMN liked    BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE story_views ADD COLUMN liked_at TIMESTAMPTZ;

-- Notifications that were read are hidden after 24 hours and cleaned up later.
CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications (read_at) WHERE read_at IS NOT NULL;
