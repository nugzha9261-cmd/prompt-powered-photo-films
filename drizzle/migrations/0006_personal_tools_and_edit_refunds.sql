CREATE TYPE public.app_role AS ENUM ('owner');
CREATE TABLE public.user_roles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 role public.app_role NOT NULL,
 UNIQUE(user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own access" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid());
INSERT INTO public.user_roles(user_id, role) VALUES ('4a7fcd21-e6e8-4c6b-af01-154f4a7d77b5', 'owner');
ALTER TABLE public.videos ADD COLUMN charged_credits integer NOT NULL DEFAULT 0 CHECK (charged_credits >= 0);
CREATE FUNCTION public.fail_video_and_refund(_video_id uuid, _message text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE film public.videos%ROWTYPE;
BEGIN
 UPDATE public.videos SET status = 'failed', error = _message, updated_at = now()
 WHERE id = _video_id AND status = 'generating' RETURNING * INTO film;
 IF NOT FOUND THEN RETURN false; END IF;
 IF film.charged_credits > 0 THEN
  PERFORM public.add_credits(film.user_id, film.charged_credits);
 END IF;
 RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.fail_video_and_refund(uuid,text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.fail_video_and_refund(uuid,text) TO service_role;