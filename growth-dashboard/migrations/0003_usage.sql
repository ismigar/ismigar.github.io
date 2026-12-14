CREATE TABLE IF NOT EXISTS usage_days (
  installation TEXT NOT NULL,
  day TEXT NOT NULL,
  version TEXT NOT NULL,
  platform TEXT NOT NULL,
  started INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  PRIMARY KEY (installation, day)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS usage_expiry ON usage_days(day);
