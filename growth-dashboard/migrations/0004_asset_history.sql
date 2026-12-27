-- Keep the source observations intact. Read just changes and observed days on each request.
CREATE TABLE release_asset_origins (
  asset_id INTEGER PRIMARY KEY,
  created_at TEXT NOT NULL
);
CREATE TABLE release_asset_days (period_date TEXT PRIMARY KEY);
INSERT INTO release_asset_days SELECT DISTINCT period_date FROM release_asset_snapshots;

CREATE TABLE release_asset_changes (
  asset_id INTEGER NOT NULL,
  captured_at TEXT NOT NULL,
  PRIMARY KEY(asset_id, captured_at)
) WITHOUT ROWID;
INSERT INTO release_asset_changes
SELECT asset_id, captured_at FROM (
  SELECT *, lag(download_count) OVER history AS previous_count,
    lag(asset_name) OVER history AS previous_name,
    lag(release_tag) OVER history AS previous_tag
  FROM release_asset_snapshots
  WINDOW history AS (PARTITION BY asset_id ORDER BY captured_at)
)
WHERE previous_count IS NOT download_count OR previous_name IS NOT asset_name
  OR previous_tag IS NOT release_tag;

-- Retain both neighbours of a late observation if needed, even for overlapping syncs.
CREATE TRIGGER record_release_observation AFTER INSERT ON release_asset_snapshots
BEGIN
  INSERT OR IGNORE INTO release_asset_days VALUES (NEW.period_date);
  INSERT OR IGNORE INTO release_asset_changes
  SELECT NEW.asset_id, NEW.captured_at WHERE NOT EXISTS (
    SELECT 1 FROM (
      SELECT download_count, asset_name, release_tag FROM release_asset_snapshots
      WHERE asset_id = NEW.asset_id AND captured_at < NEW.captured_at
      ORDER BY captured_at DESC LIMIT 1
    ) WHERE download_count = NEW.download_count AND asset_name = NEW.asset_name AND release_tag = NEW.release_tag
  );
  INSERT OR IGNORE INTO release_asset_changes
  SELECT asset_id, captured_at FROM (
    SELECT * FROM release_asset_snapshots WHERE asset_id = NEW.asset_id AND captured_at > NEW.captured_at
    ORDER BY captured_at LIMIT 1
  ) WHERE download_count != NEW.download_count OR asset_name != NEW.asset_name OR release_tag != NEW.release_tag;
END;
