create or replace function public.grant_admin_to_owner_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email_confirmed_at is not null
     and lower(new.email) = 'kareembarakatap@gmail.com' then
    insert into public.user_roles (user_id, role)
    select new.id, 'admin'::app_role
    where not exists (
      select 1 from public.user_roles
      where user_id = new.id and role = 'admin'::app_role
    );
  end if;
  return new;
end;
$$;

create trigger on_auth_user_confirmed_grant_admin
after insert on auth.users
for each row
execute function public.grant_admin_to_owner_email();

create trigger on_auth_user_email_confirmed_grant_admin
after update of email_confirmed_at on auth.users
for each row
when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
execute function public.grant_admin_to_owner_email();