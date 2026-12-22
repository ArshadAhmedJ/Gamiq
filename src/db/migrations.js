// One DDL statement per migration; the Forge SQL migration runner applies only the ones not yet applied.
export const MIGRATIONS = [
  [
    'v001_maps',
    `CREATE TABLE IF NOT EXISTS maps (
      id VARCHAR(64) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      image_key VARCHAR(255) NOT NULL,
      image_w INT NOT NULL,
      image_h INT NOT NULL,
      cal_scale DOUBLE NOT NULL,
      cal_rot DOUBLE NOT NULL,
      cal_tx DOUBLE NOT NULL,
      cal_ty DOUBLE NOT NULL,
      cal_flip_y TINYINT NOT NULL DEFAULT 0,
      eps_world DOUBLE NOT NULL,
      min_pts INT NOT NULL,
      project_key VARCHAR(32) NOT NULL
    )`,
  ],
  [
    'v002_budgets',
    `CREATE TABLE IF NOT EXISTS budgets (
      platform VARCHAR(32) PRIMARY KEY,
      budget_ms DOUBLE NOT NULL
    )`,
  ],
  [
    'v003_captures',
    `CREATE TABLE IF NOT EXISTS captures (
      id VARCHAR(64) PRIMARY KEY,
      map_id VARCHAR(64) NOT NULL,
      build INT NOT NULL,
      platform VARCHAR(32) NOT NULL,
      started_at DATETIME NOT NULL,
      frames_total INT NOT NULL,
      sample_every INT NOT NULL,
      is_seed TINYINT NOT NULL DEFAULT 0,
      INDEX idx_captures_map_build (map_id, build)
    )`,
  ],
  [
    'v004_points',
    `CREATE TABLE IF NOT EXISTS points (
      capture_id VARCHAR(64) NOT NULL,
      map_id VARCHAR(64) NOT NULL,
      x DOUBLE NOT NULL,
      y DOUBLE NOT NULL,
      z DOUBLE NOT NULL,
      frame_ms DOUBLE NOT NULL,
      over_budget TINYINT NOT NULL,
      INDEX idx_points_map_capture (map_id, capture_id),
      INDEX idx_points_map_xy (map_id, x, y)
    )`,
  ],
  [
    'v005_hotspots',
    `CREATE TABLE IF NOT EXISTS hotspots (
      id VARCHAR(64) PRIMARY KEY,
      map_id VARCHAR(64) NOT NULL,
      label VARCHAR(255) NOT NULL,
      cx DOUBLE NOT NULL,
      cy DOUBLE NOT NULL,
      radius DOUBLE NOT NULL,
      runs_affected INT NOT NULL,
      runs_visited INT NOT NULL,
      frames_over INT NOT NULL,
      worst_ms DOUBLE NOT NULL,
      p95_ms DOUBLE NOT NULL,
      first_build INT NOT NULL,
      last_bad_build INT NOT NULL,
      issue_key VARCHAR(32),
      fixed_in_build INT,
      status VARCHAR(16) NOT NULL,
      gate_message TEXT,
      is_seed TINYINT NOT NULL DEFAULT 0,
      updated_at DATETIME NOT NULL,
      INDEX idx_hotspots_map (map_id),
      INDEX idx_hotspots_issue (issue_key)
    )`,
  ],
  [
    'v006_evidence',
    `CREATE TABLE IF NOT EXISTS evidence (
      hotspot_id VARCHAR(64) NOT NULL,
      capture_id VARCHAR(64) NOT NULL,
      build INT NOT NULL,
      frames_inside INT NOT NULL,
      over_inside INT NOT NULL,
      est_frames INT NOT NULL,
      verdict VARCHAR(16) NOT NULL,
      PRIMARY KEY (hotspot_id, capture_id)
    )`,
  ],
  [
    'v007_overrides',
    `CREATE TABLE IF NOT EXISTS overrides (
      hotspot_id VARCHAR(64) NOT NULL,
      account_id VARCHAR(128) NOT NULL,
      reason TEXT NOT NULL,
      at DATETIME NOT NULL,
      INDEX idx_overrides_hotspot (hotspot_id)
    )`,
  ],
  [
    'v008_jobs',
    `CREATE TABLE IF NOT EXISTS jobs (
      id VARCHAR(64) PRIMARY KEY,
      state VARCHAR(16) NOT NULL,
      step VARCHAR(255) NOT NULL,
      progress DOUBLE NOT NULL,
      message TEXT,
      updated_at DATETIME NOT NULL
    )`,
  ],
  ['v009_hotspot_verified_build', 'ALTER TABLE hotspots ADD COLUMN verified_build INT NULL'],
  ['v010_hotspot_regressed_build', 'ALTER TABLE hotspots ADD COLUMN regressed_in_build INT NULL'],
  [
    'v011_regression_notes',
    `CREATE TABLE IF NOT EXISTS regression_notes (
      hotspot_id VARCHAR(64) NOT NULL,
      build INT NOT NULL,
      noted_at DATETIME NOT NULL,
      PRIMARY KEY (hotspot_id, build)
    )`,
  ],
  // Overrides no longer keep who made them (no personal data at rest); Jira's comment history has that.
  ['v012_overrides_drop_account', "UPDATE overrides SET account_id = 'project-admin'"],
  // Frame budget a capture was ingested with for this map (?budget_ms); NULL means the platform budget applies.
  ['v013_map_budget', 'ALTER TABLE maps ADD COLUMN budget_ms DOUBLE NULL'],
  // Optional source revision a capture was recorded from.
  ['v014_capture_commit', 'ALTER TABLE captures ADD COLUMN `commit` VARCHAR(64) NULL, ADD COLUMN vcs VARCHAR(16) NULL'],
];
