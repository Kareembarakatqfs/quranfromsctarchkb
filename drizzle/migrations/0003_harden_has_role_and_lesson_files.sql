CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
    and (_user_id = auth.uid()
         or auth.role() = 'service_role'
         or exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'))
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

DROP POLICY IF EXISTS "signed-in read lesson files" ON storage.objects;
CREATE POLICY "read files of published lessons" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'lesson-files' AND (
  public.has_role(auth.uid(), 'admin')
  OR EXISTS (select 1 from public.lessons l where l.published
     and (l.slides_file_path = storage.objects.name or l.download_file_path = storage.objects.name))
));