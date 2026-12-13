create type public.app_role as enum ('admin','student');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  first_name text not null default '' check (char_length(first_name) <= 60),
  surname text not null default '' check (char_length(surname) <= 60),
  age int check (age between 4 and 120),
  city text not null default '' check (char_length(city) <= 80),
  country_of_origin text not null default '' check (char_length(country_of_origin) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;

create policy "own roles readable" on public.user_roles for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));

create policy "own profile read" on public.profiles for select to authenticated using (id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare a int;
begin
  begin a := nullif(new.raw_user_meta_data->>'age','')::int; exception when others then a := null; end;
  if a is not null and (a < 4 or a > 120) then a := null; end if;
  insert into public.profiles (id, first_name, surname, age, city, country_of_origin)
  values (new.id,
    left(coalesce(new.raw_user_meta_data->>'first_name',''),60),
    left(coalesce(new.raw_user_meta_data->>'surname',''),60),
    a,
    left(coalesce(new.raw_user_meta_data->>'city',''),80),
    left(coalesce(new.raw_user_meta_data->>'country_of_origin',''),80));
  insert into public.user_roles (user_id, role) values (new.id, 'student');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  sort_order int not null default 0,
  title text not null check (char_length(title) between 1 and 160),
  description text not null default '',
  objectives text not null default '',
  lesson_date date,
  video_url text,
  slides_url text,
  slides_file_path text,
  download_file_path text,
  published boolean not null default false,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.lessons to authenticated;
grant all on public.lessons to service_role;
alter table public.lessons enable row level security;
create policy "students read published lessons" on public.lessons for select to authenticated using (published or public.has_role(auth.uid(),'admin'));
create policy "admins manage lessons" on public.lessons for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create trigger lessons_touch before update on public.lessons for each row execute function public.touch_updated_at();

create table public.tests (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  title text not null,
  instructions text not null default '',
  published boolean not null default false,
  allow_retake boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.tests to authenticated;
grant all on public.tests to service_role;
alter table public.tests enable row level security;
create policy "students read published tests" on public.tests for select to authenticated using ((published and exists (select 1 from public.lessons l where l.id = lesson_id and l.published)) or public.has_role(auth.uid(),'admin'));
create policy "admins manage tests" on public.tests for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create trigger tests_touch before update on public.tests for each row execute function public.touch_updated_at();

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.tests(id) on delete cascade,
  sort_order int not null default 0,
  question_type text not null default 'multiple_choice' check (question_type in ('multiple_choice','letter_recognition','letter_name','vowel_mark','vowel_recognition','sound')),
  prompt text not null,
  prompt_arabic text,
  options jsonb not null default '[]'::jsonb,
  correct_index int not null default 0,
  explanation text not null default '',
  published boolean not null default true,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.questions to authenticated;
grant all on public.questions to service_role;
alter table public.questions enable row level security;
create policy "admins manage questions" on public.questions for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create table public.test_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  test_id uuid not null references public.tests(id) on delete cascade,
  correct_count int not null,
  total int not null,
  percentage int not null,
  answers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
grant select on public.test_attempts to authenticated;
grant all on public.test_attempts to service_role;
alter table public.test_attempts enable row level security;
create policy "own attempts read" on public.test_attempts for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));

create table public.lesson_progress (
  user_id uuid not null,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  completed boolean not null default false,
  completed_at timestamptz,
  last_viewed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
grant select, insert, update, delete on public.lesson_progress to authenticated;
grant all on public.lesson_progress to service_role;
alter table public.lesson_progress enable row level security;
create policy "own progress read" on public.lesson_progress for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "own progress insert" on public.lesson_progress for insert to authenticated with check (user_id = auth.uid());
create policy "own progress update" on public.lesson_progress for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own progress delete" on public.lesson_progress for delete to authenticated using (user_id = auth.uid());

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null default '',
  platform text not null default '',
  start_at timestamptz,
  end_at timestamptz,
  time_zone text not null default 'Europe/London',
  destination_url text,
  button_text text not null default 'Watch Live',
  enabled boolean not null default false,
  frequency text not null default 'session' check (frequency in ('every_visit','session')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.announcements to anon;
grant select, insert, update, delete on public.announcements to authenticated;
grant all on public.announcements to service_role;
alter table public.announcements enable row level security;
create policy "public reads live announcements" on public.announcements for select to anon, authenticated using (enabled and (start_at is null or start_at <= now()) and (end_at is null or end_at >= now()));
create policy "admins manage announcements" on public.announcements for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create trigger ann_touch before update on public.announcements for each row execute function public.touch_updated_at();

create table public.site_settings (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);
grant select on public.site_settings to anon;
grant select, insert, update, delete on public.site_settings to authenticated;
grant all on public.site_settings to service_role;
alter table public.site_settings enable row level security;
create policy "public reads settings" on public.site_settings for select to anon, authenticated using (true);
create policy "admins manage settings" on public.site_settings for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (char_length(email) between 3 and 255 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  message text not null check (char_length(message) between 5 and 3000),
  handled boolean not null default false,
  created_at timestamptz not null default now()
);
grant insert on public.contact_messages to anon, authenticated;
grant select, update, delete on public.contact_messages to authenticated;
grant all on public.contact_messages to service_role;
alter table public.contact_messages enable row level security;
create policy "anyone can send" on public.contact_messages for insert to anon, authenticated with check (handled = false);
create policy "admins read messages" on public.contact_messages for select to authenticated using (public.has_role(auth.uid(),'admin'));
create policy "admins update messages" on public.contact_messages for update to authenticated using (public.has_role(auth.uid(),'admin'));
create policy "admins delete messages" on public.contact_messages for delete to authenticated using (public.has_role(auth.uid(),'admin'));

create or replace function public.contact_rate_limit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.contact_messages where email = new.email and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'Too many messages. Please try again later.';
  end if;
  if (select count(*) from public.contact_messages where created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Too many messages. Please try again later.';
  end if;
  return new;
end $$;
create trigger contact_rl before insert on public.contact_messages for each row execute function public.contact_rate_limit();

create or replace function public.public_lessons()
returns table (id uuid, sort_order int, title text, description text, lesson_date date, is_sample boolean, has_video boolean, has_slides boolean, has_test boolean)
language sql stable security definer set search_path = public as $$
  select l.id, l.sort_order, l.title, l.description, l.lesson_date, l.is_sample,
    coalesce(l.video_url,'') <> '',
    coalesce(l.slides_url,'') <> '' or l.slides_file_path is not null,
    exists (select 1 from public.tests t where t.lesson_id = l.id and t.published)
  from public.lessons l where l.published order by l.sort_order, l.created_at
$$;
grant execute on function public.public_lessons() to anon, authenticated;

create or replace function public.get_test_questions(_test_id uuid)
returns table (id uuid, sort_order int, question_type text, prompt text, prompt_arabic text, options jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if not exists (select 1 from public.tests t join public.lessons l on l.id = t.lesson_id
     where t.id = _test_id and ((t.published and l.published) or public.has_role(auth.uid(),'admin'))) then
    raise exception 'Test not available';
  end if;
  return query select q.id, q.sort_order, q.question_type, q.prompt, q.prompt_arabic, q.options
    from public.questions q where q.test_id = _test_id and q.published order by q.sort_order, q.created_at;
end $$;
revoke execute on function public.get_test_questions(uuid) from anon, public;
grant execute on function public.get_test_questions(uuid) to authenticated;

create or replace function public.submit_test(_test_id uuid, _answers jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); t record; q record; results jsonb := '[]'::jsonb; correct int := 0; total int := 0; chosen int; pct int; attempt_id uuid;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select tt.* into t from public.tests tt join public.lessons l on l.id = tt.lesson_id where tt.id = _test_id and tt.published and l.published;
  if not found then raise exception 'Test not available'; end if;
  if not t.allow_retake and exists (select 1 from public.test_attempts where user_id = uid and test_id = _test_id) then
    raise exception 'This test can only be taken once';
  end if;
  for q in select * from public.questions where test_id = _test_id and published order by sort_order, created_at loop
    total := total + 1;
    chosen := case when _answers ? q.id::text and jsonb_typeof(_answers->q.id::text) = 'number' then (_answers->>q.id::text)::int else null end;
    if chosen = q.correct_index then correct := correct + 1; end if;
    results := results || jsonb_build_object('question_id', q.id, 'prompt', q.prompt, 'prompt_arabic', q.prompt_arabic, 'options', q.options,
      'chosen', chosen, 'correct_index', q.correct_index, 'is_correct', coalesce(chosen = q.correct_index,false), 'explanation', q.explanation);
  end loop;
  if total = 0 then raise exception 'This test has no questions yet'; end if;
  pct := round(correct * 100.0 / total);
  insert into public.test_attempts (user_id, test_id, correct_count, total, percentage, answers)
    values (uid, _test_id, correct, total, pct, coalesce(_answers,'{}'::jsonb)) returning id into attempt_id;
  return jsonb_build_object('attempt_id', attempt_id, 'correct', correct, 'total', total, 'percentage', pct, 'allow_retake', t.allow_retake, 'results', results);
end $$;
revoke execute on function public.submit_test(uuid, jsonb) from anon, public;
grant execute on function public.submit_test(uuid, jsonb) to authenticated;

create or replace function public.get_attempt_review(_attempt_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare a record; q record; results jsonb := '[]'::jsonb; chosen int; tr record;
begin
  select * into a from public.test_attempts where id = _attempt_id and (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
  if not found then raise exception 'Attempt not found'; end if;
  select * into tr from public.tests where id = a.test_id;
  for q in select * from public.questions where test_id = a.test_id and published order by sort_order, created_at loop
    chosen := case when a.answers ? q.id::text and jsonb_typeof(a.answers->q.id::text) = 'number' then (a.answers->>q.id::text)::int else null end;
    results := results || jsonb_build_object('question_id', q.id, 'prompt', q.prompt, 'prompt_arabic', q.prompt_arabic, 'options', q.options,
      'chosen', chosen, 'correct_index', q.correct_index, 'is_correct', coalesce(chosen = q.correct_index,false), 'explanation', q.explanation);
  end loop;
  return jsonb_build_object('attempt_id', a.id, 'test_id', a.test_id, 'test_title', tr.title, 'lesson_id', tr.lesson_id, 'allow_retake', tr.allow_retake, 'correct', a.correct_count, 'total', a.total, 'percentage', a.percentage, 'created_at', a.created_at, 'results', results);
end $$;
revoke execute on function public.get_attempt_review(uuid) from anon, public;
grant execute on function public.get_attempt_review(uuid) to authenticated;

create policy "signed-in read lesson files" on storage.objects for select to authenticated using (bucket_id = 'lesson-files');
create policy "admins upload lesson files" on storage.objects for insert to authenticated with check (bucket_id = 'lesson-files' and public.has_role(auth.uid(),'admin'));
create policy "admins update lesson files" on storage.objects for update to authenticated using (bucket_id = 'lesson-files' and public.has_role(auth.uid(),'admin'));
create policy "admins delete lesson files" on storage.objects for delete to authenticated using (bucket_id = 'lesson-files' and public.has_role(auth.uid(),'admin'));

insert into public.site_settings (key, value) values
 ('youtube_channel_url',''),
 ('hero_heading','Begin Your Journey to Reading the Qur''an'),
 ('hero_text','Learn Arabic letters, vowel marks, and the foundations of Qur''an reading through simple, structured lessons designed for beginners.'),
 ('about_text', E'Quran From Scratch is an educational platform designed to help beginners build the foundations needed to read Arabic for the Qur''an.\n\nThrough structured lessons, guided practice, and interactive tests, students can learn step by step at their own pace.'),
 ('contact_intro','Have a question about the lessons or your account? Send us a message and we will get back to you.');

with l1 as (insert into public.lessons (sort_order,title,description,objectives,published,is_sample) values
  (1,'Introduction to Arabic Letters','Learn what Arabic letters are and how they are written.', E'Recognise that Arabic is read from right to left\nIdentify the first letters of the alphabet\nNotice how dots change a letter', true, true) returning id),
 t1 as (insert into public.tests (lesson_id,title,instructions,published) select id,'Lesson 1 Test: Arabic Letters','Choose the best answer for each question.',true from l1 returning id)
insert into public.questions (test_id,sort_order,question_type,prompt,prompt_arabic,options,correct_index,explanation) select t1.id, v.* from t1, (values
 (1,'letter_recognition','Which of these is the Arabic letter Alif?',null,'["ا","ب","ت","ن"]'::jsonb,0,'Alif (ا) is a single vertical stroke with no dots.'),
 (2,'letter_name','What is the name of this letter?','ب','["Jeem","Baa","Dal","Seen"]'::jsonb,1,'ب is called Baa. It has one dot below.'),
 (3,'multiple_choice','In which direction is Arabic written?',null,'["Left to right","Right to left","Top to bottom","It depends on the word"]'::jsonb,1,'Arabic is always written and read from right to left.'),
 (4,'letter_recognition','Which letter has two dots above it?',null,'["ب","ت","ث","ن"]'::jsonb,1,'ت (Taa) has two dots above. ث has three, and ب has one dot below.'),
 (5,'letter_name','What is the name of this letter?','م','["Meem","Noon","Waw","Haa"]'::jsonb,0,'م is called Meem.')
) as v(sort_order,question_type,prompt,prompt_arabic,options,correct_index,explanation);

with l2 as (insert into public.lessons (sort_order,title,description,objectives,published,is_sample) values
  (2,'Fatha','Learn how the Fatha vowel mark changes the sound of a letter.', E'Recognise the Fatha mark\nRead letters with a Fatha', true, true) returning id),
 t2 as (insert into public.tests (lesson_id,title,instructions,published) select id,'Lesson 2 Test: Fatha','Choose the correct sound or mark.',true from l2 returning id)
insert into public.questions (test_id,sort_order,question_type,prompt,prompt_arabic,options,correct_index,explanation) select t2.id, v.* from t2, (values
 (1,'vowel_mark','A Fatha gives a letter which short vowel sound?','ـَ','["''i'' as in sit","''a'' as in cat","''u'' as in put","No vowel sound"]'::jsonb,1,'Fatha is a small stroke above the letter and adds a short ''a'' sound.'),
 (2,'sound','How is this read?','بَ','["bi","bu","ba","b"]'::jsonb,2,'Baa + Fatha = ba.'),
 (3,'multiple_choice','Where is the Fatha written?',null,'["Below the letter","Above the letter","Inside the letter","After the word"]'::jsonb,1,'The Fatha sits above the letter.'),
 (4,'vowel_recognition','Which of these letters carries a Fatha?',null,'["بِ","بُ","بَ","ب"]'::jsonb,2,'بَ shows the small diagonal stroke above — the Fatha.'),
 (5,'sound','How is this read?','مَ','["mi","ma","mu","m"]'::jsonb,1,'Meem + Fatha = ma.')
) as v(sort_order,question_type,prompt,prompt_arabic,options,correct_index,explanation);

with l3 as (insert into public.lessons (sort_order,title,description,objectives,published,is_sample) values
  (3,'Kasrah and Damma','Learn the sounds of Kasrah and Damma and practise recognising them.', E'Recognise Kasrah and Damma\nRead letters with each vowel mark', true, true) returning id),
 t3 as (insert into public.tests (lesson_id,title,instructions,published) select id,'Lesson 3 Test: Kasrah & Damma','Choose the correct sound or mark.',true from l3 returning id)
insert into public.questions (test_id,sort_order,question_type,prompt,prompt_arabic,options,correct_index,explanation) select t3.id, v.* from t3, (values
 (1,'multiple_choice','Where is the Kasrah written?','ـِ','["Above the letter","Below the letter","Before the letter","At the end of the word"]'::jsonb,1,'Kasrah is a small stroke below the letter and gives a short ''i'' sound.'),
 (2,'sound','How is this read?','بِ','["ba","bu","bi","b"]'::jsonb,2,'Baa + Kasrah = bi.'),
 (3,'vowel_mark','A Damma gives which short vowel sound?','ـُ','["a","i","u","No vowel"]'::jsonb,2,'Damma is a small curl above the letter and adds a short ''u'' sound.'),
 (4,'sound','How is this read?','تُ','["ta","ti","tu","t"]'::jsonb,2,'Taa + Damma = tu.'),
 (5,'vowel_recognition','Which letter carries a Kasrah?',null,'["سَ","سُ","سِ","س"]'::jsonb,2,'سِ shows the small stroke below — the Kasrah.')
) as v(sort_order,question_type,prompt,prompt_arabic,options,correct_index,explanation);