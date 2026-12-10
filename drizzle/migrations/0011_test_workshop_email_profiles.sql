INSERT INTO public.workshops (
  id, slug, name, logo_url, brand_color, address, phone, tax_rate, demo_mode
) VALUES (
  '77777777-7777-7777-7777-777777777777',
  'test-workshop-booking-demo',
  'TEST WORKSHOP',
  NULL,
  '#1b8ed4',
  'Read-only integration test',
  '',
  0,
  false
)
ON CONFLICT (id) DO NOTHING;

CREATE UNIQUE INDEX IF NOT EXISTS customers_test_workshop_user_unique
ON public.customers (user_id)
WHERE user_id IS NOT NULL
  AND workshop_id = '77777777-7777-7777-7777-777777777777';

CREATE OR REPLACE FUNCTION public.save_test_workshop_profile(
  _name text,
  _mobile text,
  _plate text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  _uid uuid := auth.uid();
  _wid uuid;
  _cid uuid;
  _vehicle_id uuid;
  _vehicle_customer_id uuid;
  _mobile_owner uuid;
  _verified_email text;
  _email_confirmed timestamptz;
  _clean_name text := regexp_replace(trim(coalesce(_name, '')), '\s+', ' ', 'g');
  _clean_mobile text := regexp_replace(coalesce(_mobile, ''), '\D', '', 'g');
  _clean_plate text := upper(regexp_replace(coalesce(_plate, ''), '\s', '', 'g'));
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;

  SELECT id INTO _wid FROM public.workshops
  WHERE id = '77777777-7777-7777-7777-777777777777'
    AND slug = 'test-workshop-booking-demo';
  IF _wid IS NULL THEN RAISE EXCEPTION 'UNKNOWN_WORKSHOP'; END IF;

  SELECT lower(email), email_confirmed_at INTO _verified_email, _email_confirmed
  FROM auth.users WHERE id = _uid;
  IF _email_confirmed IS NULL
     OR _verified_email IS NULL
     OR length(_verified_email) > 254
     OR _verified_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'EMAIL_NOT_VERIFIED';
  END IF;

  IF length(_clean_mobile) = 10 AND left(_clean_mobile, 2) = '65' THEN
    _clean_mobile := substr(_clean_mobile, 3);
  END IF;
  IF _clean_mobile !~ '^[89][0-9]{7}$' THEN RAISE EXCEPTION 'INVALID_MOBILE'; END IF;
  IF length(_clean_name) NOT BETWEEN 2 AND 80 THEN RAISE EXCEPTION 'INVALID_NAME'; END IF;
  IF _clean_plate !~ '^[A-Z]{1,3}[0-9]{1,4}[A-Z]$' THEN RAISE EXCEPTION 'INVALID_PLATE'; END IF;

  SELECT id INTO _cid FROM public.customers
  WHERE workshop_id = _wid AND user_id = _uid;

  SELECT user_id INTO _mobile_owner FROM public.customers
  WHERE workshop_id = _wid AND mobile = _clean_mobile
    AND (_cid IS NULL OR id <> _cid);
  IF _mobile_owner IS NOT NULL OR EXISTS (
    SELECT 1 FROM public.customers
    WHERE workshop_id = _wid AND mobile = _clean_mobile
      AND (_cid IS NULL OR id <> _cid)
  ) THEN
    RAISE EXCEPTION 'MOBILE_IN_USE';
  END IF;

  IF _cid IS NULL THEN
    INSERT INTO public.customers (workshop_id, user_id, name, mobile, email)
    VALUES (_wid, _uid, _clean_name, _clean_mobile, _verified_email)
    RETURNING id INTO _cid;
  ELSE
    UPDATE public.customers
    SET name = _clean_name, mobile = _clean_mobile, email = _verified_email
    WHERE id = _cid AND user_id = _uid;
  END IF;

  SELECT id, customer_id INTO _vehicle_id, _vehicle_customer_id
  FROM public.vehicles WHERE workshop_id = _wid AND plate = _clean_plate;
  IF _vehicle_id IS NOT NULL THEN
    IF _vehicle_customer_id <> _cid THEN RAISE EXCEPTION 'PLATE_IN_USE'; END IF;
    RETURN _vehicle_id;
  END IF;

  IF (SELECT count(*) FROM public.vehicles WHERE customer_id = _cid) >= 50 THEN
    RAISE EXCEPTION 'TOO_MANY_VEHICLES';
  END IF;

  INSERT INTO public.vehicles (
    workshop_id, customer_id, plate, make, model, year, mileage_km
  ) VALUES (
    _wid, _cid, _clean_plate, '', '', 0, 0
  ) RETURNING id INTO _vehicle_id;
  RETURN _vehicle_id;
END;
$$;

REVOKE ALL ON FUNCTION public.save_test_workshop_profile(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_test_workshop_profile(text, text, text) TO authenticated;