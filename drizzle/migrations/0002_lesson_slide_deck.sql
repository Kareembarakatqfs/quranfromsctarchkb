ALTER TABLE public.lessons ADD COLUMN IF NOT EXISTS slide_deck jsonb;
create or replace function public.public_lessons()
returns table (id uuid, sort_order int, title text, description text, lesson_date date, is_sample boolean, has_video boolean, has_slides boolean, has_test boolean)
language sql stable security definer set search_path = public as $$
  select l.id, l.sort_order, l.title, l.description, l.lesson_date, l.is_sample,
    coalesce(l.video_url,'') <> '',
    coalesce(l.slides_url,'') <> '' or l.slides_file_path is not null or l.slide_deck is not null,
    exists (select 1 from public.tests t where t.lesson_id = l.id and t.published)
  from public.lessons l where l.published order by l.sort_order, l.created_at
$$;
grant execute on function public.public_lessons() to anon, authenticated;