-- Stefan records when he starts and finishes pouring a nightguard.
CREATE TABLE nightguard_pour_times (
  case_id uuid PRIMARY KEY REFERENCES cases (id),
  technician_id uuid NOT NULL REFERENCES profiles (id),
  started_at timestamptz,
  finished_at timestamptz
);

ALTER TABLE nightguard_pour_times ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON nightguard_pour_times TO zann_app;

CREATE POLICY nightguard_pour_select ON nightguard_pour_times FOR SELECT TO zann_app USING (
  technician_id = app.uid()
  OR EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = app.uid()
      AND p.active
      AND lower(p.email) IN (
        'ned.bogdanovic@zann-lab.test',
        'keral.patel@zann-lab.test'
      )
  )
);

CREATE POLICY nightguard_pour_insert ON nightguard_pour_times FOR INSERT TO zann_app WITH CHECK (
  technician_id = app.uid()
  AND EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = app.uid()
      AND p.active
      AND lower(p.email) = 'stefan.milisic@zann-lab.test'
  )
);

CREATE POLICY nightguard_pour_update ON nightguard_pour_times FOR UPDATE TO zann_app USING (
  technician_id = app.uid()
  AND EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = app.uid()
      AND p.active
      AND lower(p.email) = 'stefan.milisic@zann-lab.test'
  )
) WITH CHECK (
  technician_id = app.uid()
);
