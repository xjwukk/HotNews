CREATE TABLE IF NOT EXISTS github_weekly_entries (
  week_start date NOT NULL REFERENCES github_weekly_weeks(week_start) ON DELETE CASCADE,
  rank integer NOT NULL,
  repo text NOT NULL,
  html_url text NOT NULL,
  description text,
  language text,
  stars_total integer,
  stars_week integer,
  PRIMARY KEY (week_start, rank)
);
