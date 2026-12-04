CREATE OR REPLACE FUNCTION public.apply_store_event(
  _event_id text, _user_id uuid, _environment text, _transaction_id text,
  _original_transaction_id text, _product_id text, _event_ms bigint,
  _expires_at timestamptz, _revoked boolean, _paid boolean
) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE _owner uuid; _original text; _grant integer; _inserted integer; _new_payment boolean := false;
BEGIN
  IF _environment NOT IN ('PRODUCTION','SANDBOX') OR _event_ms < 0 OR _expires_at IS NULL THEN
    RAISE EXCEPTION 'Invalid subscription event';
  END IF;
  _grant := CASE _product_id WHEN 'cineflow_weekly' THEN 8 WHEN 'cineflow_monthly' THEN 25 WHEN 'cineflow_quarterly' THEN 60 ELSE NULL END;
  IF _grant IS NULL THEN RAISE EXCEPTION 'Unknown subscription product'; END IF;
  IF NOT _paid THEN _grant := 0; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('payment:' || _environment || ':' || _transaction_id, 0));
  PERFORM pg_advisory_xact_lock(hashtextextended('subscription:' || _environment || ':' || _original_transaction_id, 0));
  SELECT user_id INTO _owner FROM public.store_subscriptions
    WHERE environment = _environment AND original_transaction_id = _original_transaction_id;
  IF FOUND AND _owner IS DISTINCT FROM _user_id THEN RAISE EXCEPTION 'Subscription belongs to another account'; END IF;
  SELECT user_id, original_transaction_id INTO _owner, _original FROM public.store_payments
    WHERE environment = _environment AND transaction_id = _transaction_id;
  IF FOUND AND (_owner IS DISTINCT FROM _user_id OR _original IS DISTINCT FROM _original_transaction_id) THEN RAISE EXCEPTION 'Payment belongs to another account or subscription'; END IF;
  INSERT INTO public.store_events(event_id) VALUES (_event_id) ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS _inserted = ROW_COUNT;
  IF _inserted = 0 THEN RETURN 'duplicate'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.user_credits WHERE user_id = _user_id) THEN RAISE EXCEPTION 'Credit account missing'; END IF;
  IF _grant > 0 THEN
    INSERT INTO public.store_payments(environment, transaction_id, original_transaction_id, user_id, product_id, credits)
      VALUES (_environment, _transaction_id, _original_transaction_id, _user_id, _product_id, _grant) ON CONFLICT DO NOTHING;
    GET DIAGNOSTICS _inserted = ROW_COUNT;
    _new_payment := _inserted > 0;
    IF _new_payment THEN
      UPDATE public.user_credits SET balance = balance + _grant, updated_at = now() WHERE user_id = _user_id;
    END IF;
  END IF;
  INSERT INTO public.store_subscriptions(environment, original_transaction_id, user_id, product_id, expires_at, revoked, last_event_ms)
    VALUES (_environment, _original_transaction_id, _user_id, _product_id, _expires_at, _revoked, _event_ms)
  ON CONFLICT (environment, original_transaction_id) DO UPDATE SET
    product_id = EXCLUDED.product_id, expires_at = EXCLUDED.expires_at,
    revoked = EXCLUDED.revoked OR (public.store_subscriptions.revoked AND NOT _new_payment),
    last_event_ms = EXCLUDED.last_event_ms
  WHERE EXCLUDED.last_event_ms > public.store_subscriptions.last_event_ms
    OR (EXCLUDED.last_event_ms = public.store_subscriptions.last_event_ms AND EXCLUDED.revoked);
  RETURN 'processed';
END;
$fn$;
REVOKE ALL ON FUNCTION public.apply_store_event(text,uuid,text,text,text,text,bigint,timestamptz,boolean,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_store_event(text,uuid,text,text,text,text,bigint,timestamptz,boolean,boolean) TO service_role;

-- Subtransaction tests roll back all test rows, including on success.
DO $test$
DECLARE u uuid := gen_random_uuid(); prefix text := gen_random_uuid()::text; b integer;
BEGIN
  BEGIN
    INSERT INTO public.user_credits(user_id, balance) VALUES(u,7);
    PERFORM public.apply_store_event(prefix||':week',u,'PRODUCTION',prefix||':tx1',prefix||':sub','cineflow_weekly',100,'2030-01-01',false,true);
    SELECT balance INTO b FROM public.user_credits WHERE user_id=u;
    IF b IS DISTINCT FROM 15 THEN RAISE EXCEPTION 'Weekly must grant 8: %',b; END IF;
    PERFORM public.apply_store_event(prefix||':month',u,'PRODUCTION',prefix||':tx2',prefix||':sub','cineflow_monthly',200,'2030-02-01',false,true);
    SELECT balance INTO b FROM public.user_credits WHERE user_id=u;
    IF b IS DISTINCT FROM 40 THEN RAISE EXCEPTION 'Monthly must grant 25: %',b; END IF;
    PERFORM public.apply_store_event(prefix||':quarter',u,'PRODUCTION',prefix||':tx3',prefix||':sub','cineflow_quarterly',300,'2030-05-01',false,true);
    SELECT balance INTO b FROM public.user_credits WHERE user_id=u;
    IF b IS DISTINCT FROM 100 THEN RAISE EXCEPTION 'Quarterly must grant 60: %',b; END IF;
    PERFORM public.apply_store_event(prefix||':duplicate',u,'PRODUCTION',prefix||':tx3',prefix||':sub','cineflow_quarterly',301,'2030-05-01',false,true);
    SELECT balance INTO b FROM public.user_credits WHERE user_id=u;
    IF b IS DISTINCT FROM 100 THEN RAISE EXCEPTION 'Duplicate transaction awarded credits'; END IF;
    IF has_function_privilege('authenticated','public.apply_store_event(text,uuid,text,text,text,text,bigint,timestamptz,boolean,boolean)','EXECUTE') THEN RAISE EXCEPTION 'Customers can grant credits'; END IF;
    RAISE EXCEPTION USING ERRCODE = 'Z0001', MESSAGE = 'Rollback successful credit tests';
  EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL;
  END;
END;
$test$;