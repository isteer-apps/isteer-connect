-- iSteer Pulse: daily Activity, Progress & Outcome (APO) record.
-- Shares users and login with iSteer Connect so it can become a tab there later.

ALTER TABLE users ADD COLUMN pulse_admin  BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN pulse_active BOOLEAN NOT NULL DEFAULT FALSE;  -- takes part in daily reporting
ALTER TABLE users ADD COLUMN pulse_start  DATE;                            -- first day they are expected to report

ALTER TABLE push_subscriptions ADD COLUMN app VARCHAR(16) NOT NULL DEFAULT 'CONNECT';
CREATE INDEX idx_push_user_app ON push_subscriptions (user_id, app);

-- One row per person per day: a report, or a day marked as leave.
CREATE TABLE pulse_entries (
  id            BIGSERIAL PRIMARY KEY,
  user_id       BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entry_date    DATE        NOT NULL,
  kind          VARCHAR(12) NOT NULL,              -- REPORT | LEAVE
  activity      TEXT,
  progress      TEXT,
  outcome       TEXT,
  challenges    TEXT,
  submitted_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  edit_count    INT         NOT NULL DEFAULT 0,
  UNIQUE (user_id, entry_date)
);
CREATE INDEX idx_pulse_entries_date ON pulse_entries (entry_date);

-- Feedback on a day's entry (entry_date set) or a general "contact admin" thread (entry_date null).
CREATE TABLE pulse_comments (
  id          BIGSERIAL PRIMARY KEY,
  owner_id    BIGINT        NOT NULL REFERENCES users(id) ON DELETE CASCADE,  -- the employee the thread belongs to
  entry_date  DATE,
  author_id   BIGINT        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  from_admin  BOOLEAN       NOT NULL,
  body        VARCHAR(2000) NOT NULL,
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
  read_at     TIMESTAMPTZ                                                   -- read by the other side
);
CREATE INDEX idx_pulse_comments_owner ON pulse_comments (owner_id, entry_date, id);

CREATE TABLE pulse_groups (
  id          BIGSERIAL PRIMARY KEY,
  name        VARCHAR(60)  NOT NULL UNIQUE,
  description VARCHAR(200),
  color       VARCHAR(9)   NOT NULL DEFAULT '#077BB1',
  created_by  BIGINT REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE pulse_group_members (
  group_id  BIGINT NOT NULL REFERENCES pulse_groups(id) ON DELETE CASCADE,
  user_id   BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (group_id, user_id)
);

CREATE TABLE pulse_holidays (
  day   DATE PRIMARY KEY,
  name  VARCHAR(80) NOT NULL
);

CREATE TABLE pulse_settings (
  key    VARCHAR(40) PRIMARY KEY,
  value  VARCHAR(1000) NOT NULL
);

CREATE TABLE pulse_notifications (
  id          BIGSERIAL PRIMARY KEY,
  user_id     BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type        VARCHAR(24)  NOT NULL,
  title       VARCHAR(160) NOT NULL,
  body        VARCHAR(300),
  link        VARCHAR(300),
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  read_at     TIMESTAMPTZ
);
CREATE INDEX idx_pulse_notifications_user ON pulse_notifications (user_id, id DESC);

-- Makes background jobs run once even if they are triggered several times (server wake-ups, retries).
CREATE TABLE job_log (
  job      VARCHAR(40) NOT NULL,
  run_key  VARCHAR(40) NOT NULL,
  ran_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (job, run_key)
);
