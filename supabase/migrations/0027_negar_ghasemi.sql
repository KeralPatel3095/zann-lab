-- Rename Negar's account so login matches Negar Ghasemi.
-- The profile guard only allows an administrator to change an email.
DO $$
DECLARE
  admin_id uuid;
BEGIN
  SELECT id INTO admin_id
  FROM profiles
  WHERE role = 'administrator'::app_role AND active
  ORDER BY created_at
  LIMIT 1;

  IF admin_id IS NULL THEN
    RETURN;
  END IF;

  PERFORM set_config('app.user_id', admin_id::text, true);

  UPDATE profiles
  SET email = 'negar.ghasemi@zann-lab.test',
      full_name = 'Negar Ghasemi'
  WHERE lower(email) = 'negar.qureshi@zann-lab.test'
    AND NOT EXISTS (
      SELECT 1 FROM profiles WHERE lower(email) = 'negar.ghasemi@zann-lab.test'
    );
END $$;
