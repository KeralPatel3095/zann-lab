-- Zoca's crown and bridge steps. A missing row means the case is still new.
CREATE TABLE crown_production (
  case_id uuid PRIMARY KEY REFERENCES cases (id),
  path text NOT NULL CHECK (path IN ('digital', 'physical')),
  step text NOT NULL CHECK (step IN ('pouring', 'scanning', 'designing', 'sending', 'away', 'finish', 'done')),
  started_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE crown_production ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON crown_production TO zann_app;

CREATE POLICY crown_production_select ON crown_production FOR SELECT TO zann_app USING (
  app.can_read_case(case_id)
);

CREATE POLICY crown_production_insert ON crown_production FOR INSERT TO zann_app WITH CHECK (
  app.can_read_case(case_id)
  AND EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = app.uid()
      AND p.active
      AND (
        lower(p.email) = 'zoca.bogdanovic@zann-lab.test'
        OR lower(p.email) IN (
          'keral.patel@zann-lab.test',
          'ana.bogdanovic@zann-lab.test',
          'parneet.kaur@zann-lab.test'
        )
      )
  )
);

CREATE POLICY crown_production_update ON crown_production FOR UPDATE TO zann_app USING (
  app.can_read_case(case_id)
  AND EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = app.uid()
      AND p.active
      AND (
        lower(p.email) = 'zoca.bogdanovic@zann-lab.test'
        OR lower(p.email) IN (
          'keral.patel@zann-lab.test',
          'ana.bogdanovic@zann-lab.test',
          'parneet.kaur@zann-lab.test'
        )
      )
  )
) WITH CHECK (
  app.can_read_case(case_id)
);
