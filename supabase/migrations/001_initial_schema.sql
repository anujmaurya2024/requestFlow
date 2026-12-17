create type public.user_role as enum ('creator', 'reviewer');
create type public.request_status as enum ('draft', 'submitted', 'approved', 'rejected', 'cancelled');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'creator',
  created_at timestamptz not null default now()
);

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 3 and 120),
  description text not null check (char_length(btrim(description)) between 10 and 2000),
  status public.request_status not null default 'draft',
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index requests_creator_created_at_idx on public.requests (created_by, created_at desc);
create index requests_status_created_at_idx on public.requests (status, created_at desc);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger requests_set_updated_at
before update on public.requests
for each row execute function public.set_updated_at();

-- New users always start as Creators. Reviewer promotion is an admin-only setup step.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, role)
  values (new.id, 'creator')
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- This is the only authenticated path that can update a request's status.
create function public.transition_request(p_request_id uuid, p_action text)
returns setof public.requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_role public.user_role;
  v_owner uuid;
  v_current public.request_status;
  v_next public.request_status;
  v_expected_role public.user_role;
begin
  if v_user_id is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;

  select profiles.role into v_role from public.profiles where profiles.id = v_user_id;
  if v_role is null then
    raise exception 'A user profile is required.' using errcode = '42501';
  end if;

  case p_action
    when 'submit' then v_expected_role := 'creator'; v_next := 'submitted';
    when 'approve' then v_expected_role := 'reviewer'; v_next := 'approved';
    when 'reject' then v_expected_role := 'reviewer'; v_next := 'rejected';
    when 'cancel' then v_expected_role := 'creator'; v_next := 'cancelled';
    else raise exception 'Unsupported request action.' using errcode = '22023';
  end case;

  if v_role <> v_expected_role then
    raise exception 'This role cannot perform the requested action.' using errcode = '42501';
  end if;

  select requests.created_by, requests.status into v_owner, v_current
  from public.requests where requests.id = p_request_id;
  if not found then
    raise exception 'Request not found.' using errcode = 'P0002';
  end if;

  if v_role = 'creator' and v_owner <> v_user_id then
    raise exception 'You can only change your own requests.' using errcode = '42501';
  end if;
  if v_role = 'reviewer' and v_current not in ('submitted', 'approved', 'rejected') then
    raise exception 'This request is not available for review.' using errcode = '42501';
  end if;

  if p_action = 'submit' and v_current <> 'draft' then
    raise exception 'Only a draft can be submitted.' using errcode = '40001';
  elsif p_action = 'approve' and v_current <> 'submitted' then
    raise exception 'Only a submitted request can be approved.' using errcode = '40001';
  elsif p_action = 'reject' and v_current <> 'submitted' then
    raise exception 'Only a submitted request can be rejected.' using errcode = '40001';
  elsif p_action = 'cancel' and v_current not in ('draft', 'submitted', 'rejected') then
    raise exception 'This request can no longer be cancelled.' using errcode = '40001';
  end if;

  return query
  update public.requests set status = v_next
  where id = p_request_id and status = v_current
  returning *;
  if not found then
    raise exception 'The request changed before this action completed. Refresh and try again.' using errcode = '40001';
  end if;
end;
$$;

revoke all on function public.transition_request(uuid, text) from public, anon;
grant execute on function public.transition_request(uuid, text) to authenticated;

alter table public.profiles enable row level security;
alter table public.requests enable row level security;
revoke all on public.profiles from anon, authenticated;
revoke all on public.requests from anon, authenticated;
grant usage on schema public to authenticated;
grant usage on type public.user_role, public.request_status to authenticated;
grant select on public.profiles to authenticated;
grant select on public.requests to authenticated;
grant insert (title, description, created_by) on public.requests to authenticated;

create policy "Users can read their own profile"
on public.profiles for select to authenticated
using (id = (select auth.uid()));

create policy "Creators and reviewers can read permitted requests"
on public.requests for select to authenticated
using (
  (created_by = (select auth.uid()) and exists (
    select 1 from public.profiles
    where profiles.id = (select auth.uid()) and profiles.role = 'creator'
  ))
  or
  (status in ('submitted', 'approved', 'rejected') and exists (
    select 1 from public.profiles
    where profiles.id = (select auth.uid()) and profiles.role = 'reviewer'
  ))
);

create policy "Creators can create their own drafts"
on public.requests for insert to authenticated
with check (
  created_by = (select auth.uid())
  and status = 'draft'
  and exists (
    select 1 from public.profiles
    where profiles.id = (select auth.uid()) and profiles.role = 'creator'
  )
);
