-- Negar and Zoca read Stefan's pour clock so their feeds can show Scanning done.
DROP POLICY IF EXISTS nightguard_pour_select ON nightguard_pour_times;

CREATE POLICY nightguard_pour_select ON nightguard_pour_times FOR SELECT TO zann_app USING (
  technician_id = app.uid()
  OR app.can_read_case(case_id)
  OR EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = app.uid()
      AND p.active
      AND lower(p.email) IN (
        'ned.bogdanovic@zann-lab.test',
        'keral.patel@zann-lab.test',
        'negar.ghasemi@zann-lab.test',
        'zoca.bogdanovic@zann-lab.test',
        'ana.bogdanovic@zann-lab.test',
        'parneet.kaur@zann-lab.test'
      )
  )
);
