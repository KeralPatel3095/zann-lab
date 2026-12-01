-- Stefan times pouring, articulation, and scan separately.
ALTER TABLE nightguard_pour_times
  ADD COLUMN IF NOT EXISTS pour_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS pour_finished_at timestamptz,
  ADD COLUMN IF NOT EXISTS articulate_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS articulate_finished_at timestamptz,
  ADD COLUMN IF NOT EXISTS scan_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS scan_finished_at timestamptz;

-- A case already started, and not finished, is in pouring.
UPDATE nightguard_pour_times
SET pour_started_at = started_at
WHERE pour_started_at IS NULL
  AND started_at IS NOT NULL
  AND finished_at IS NULL;
