drop policy if exists "public reads settings" on public.site_settings;
create policy "public reads settings" on public.site_settings for select to anon, authenticated
using (key in ('youtube_channel_url','hero_heading','hero_text','about_text','contact_intro'));

drop policy if exists "read files of published lessons" on storage.objects;
create policy "read files of published lessons" on storage.objects for select to authenticated
using (bucket_id = 'lesson-files' and (
  public.has_role((select auth.uid()), 'admin'::public.app_role)
  or (public.has_role((select auth.uid()), 'student'::public.app_role)
      and exists (select 1 from public.lessons l where l.published and (l.slides_file_path = objects.name or l.download_file_path = objects.name)))
));