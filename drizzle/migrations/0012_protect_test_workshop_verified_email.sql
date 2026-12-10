CREATE OR REPLACE FUNCTION public.update_my_profile(
  _workshop_id uuid,
  _name text,
  _email text,
  _company text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _cid uuid;
  _clean_name text := regexp_replace(trim(coalesce(_name, '')), '\s+', ' ', 'g');
  _clean_email text := lower(trim(coalesce(_email, '')));
  _clean_company text := nullif(regexp_replace(trim(coalesce(_company, '')), '\s+', ' ', 'g'), '');
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF _workshop_id = '77777777-7777-7777-7777-777777777777' THEN
    RAISE EXCEPTION 'USE_TEST_WORKSHOP_PROFILE';
  END IF;

  SELECT id INTO _cid FROM public.customers
  WHERE workshop_id = _workshop_id AND user_id = auth.uid();
  IF _cid IS NULL THEN RAISE EXCEPTION 'Not a customer of this workshop'; END IF;

  IF length(_clean_name) NOT BETWEEN 2 AND 80 THEN RAISE EXCEPTION 'INVALID_NAME'; END IF;
  IF length(_clean_email) > 254 OR _clean_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'INVALID_EMAIL';
  END IF;
  IF _clean_company IS NOT NULL AND length(_clean_company) > 80 THEN
    RAISE EXCEPTION 'INVALID_COMPANY';
  END IF;

  UPDATE public.customers
  SET name = _clean_name, email = _clean_email, company_name = _clean_company
  WHERE id = _cid;
END;
$$;
REVOKE ALL ON FUNCTION public.update_my_profile(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_my_profile(uuid, text, text, text) TO authenticated;