CREATE TABLE IF NOT EXISTS github_weekly_weeks (
  week_start date PRIMARY KEY,
  week_end date NOT NULL,
  source text NOT NULL,
  fetched_at timestamptz NOT NULL
);
