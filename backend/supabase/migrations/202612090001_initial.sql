-- Run on a fresh Supabase project with the auth/storage schemas, API roles,
-- and supabase_realtime publication already provided by Supabase.
create extension if not exists pgcrypto;

create type public.report_status as enum ('new','under_review','in_progress','resolved','rejected');
create type public.app_role as enum ('citizen','moderator','admin');
create type public.report_priority as enum ('low','normal','high','urgent');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  avatar_path text,
  neighborhood text,
  preferred_language text not null default 'ar' check (preferred_language in ('ar','fr')),
  preferred_theme text not null default 'light' check (preferred_theme in ('light','dark')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  role public.app_role not null default 'citizen',
  created_at timestamptz not null default now()
);
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name_ar text not null, name_fr text not null,
  description_ar text not null default '', description_fr text not null default '',
  icon text not null default 'CircleHelp', is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  category_id uuid not null references public.categories(id),
  title text not null check (char_length(title) between 8 and 120),
  description text not null check (char_length(description) between 20 and 3000),
  location_name text not null check (char_length(location_name) between 2 and 150),
  neighborhood text,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  status public.report_status not null default 'new',
  priority public.report_priority not null default 'normal',
  primary_image_path text,
  internal_note text,
  duplicate_of uuid references public.reports(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create table public.report_images (
  id uuid primary key default gen_random_uuid(), report_id uuid not null references public.reports(id) on delete cascade,
  storage_path text not null, created_at timestamptz not null default now()
);
create table public.report_contacts (
  report_id uuid primary key references public.reports(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  contact text not null check(char_length(contact) between 2 and 200),
  created_at timestamptz not null default now()
);
create table public.votes (
  id uuid primary key default gen_random_uuid(), report_id uuid not null references public.reports(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade, created_at timestamptz not null default now(),
  unique(report_id,user_id)
);
create table public.comments (
  id uuid primary key default gen_random_uuid(), report_id uuid not null references public.reports(id) on delete cascade,
  user_id uuid not null references auth.users(id), content text not null check(char_length(content) between 2 and 1000),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz
);
create table public.report_follows (
  id uuid primary key default gen_random_uuid(), report_id uuid not null references public.reports(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade, created_at timestamptz not null default now(),
  unique(report_id,user_id)
);
create table public.report_status_history (
  id uuid primary key default gen_random_uuid(), report_id uuid not null references public.reports(id) on delete cascade,
  old_status public.report_status, new_status public.report_status not null,
  changed_by uuid references auth.users(id), public_note text, created_at timestamptz not null default now()
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  report_id uuid references public.reports(id) on delete cascade, type text not null,
  title text not null, body text not null, is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(), actor_id uuid references auth.users(id),
  action text not null, entity_type text not null, entity_id uuid, metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create table public.report_flags (
  id uuid primary key default gen_random_uuid(), report_id uuid not null references public.reports(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null, details text, status text not null default 'pending' check(status in ('pending','reviewed','dismissed')),
  created_at timestamptz not null default now(), unique(report_id, reporter_id)
);
create table public.platform_settings (
  id uuid primary key default gen_random_uuid(), key text not null unique, value jsonb not null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id)
);
create index reports_status_created_idx on public.reports(status,created_at desc) where deleted_at is null;
create index reports_category_idx on public.reports(category_id) where deleted_at is null;
create index reports_created_idx on public.reports(created_at desc) where deleted_at is null;
create index reports_geo_idx on public.reports(latitude,longitude);
create index reports_user_idx on public.reports(user_id,created_at desc);
create index comments_report_idx on public.comments(report_id,created_at);
create index notifications_user_idx on public.notifications(user_id,is_read,created_at desc);
create index history_report_idx on public.report_status_history(report_id,created_at);
create index audit_created_idx on public.audit_logs(created_at desc);

create function public.has_role(required public.app_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.user_roles where user_id = (select auth.uid()) and
    (role = required or role = 'admin' and required = 'moderator'))
$$;
revoke all on function public.has_role(public.app_role) from public;
grant execute on function public.has_role(public.app_role) to anon, authenticated;

create function public.public_contributor_count() returns bigint
language sql stable security definer set search_path = '' as $$
  select count(distinct user_id) from public.reports where deleted_at is null and status <> 'rejected'
$$;
revoke all on function public.public_contributor_count() from public;
grant execute on function public.public_contributor_count() to anon, authenticated;

create function public.public_registration_count() returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from public.profiles
$$;
revoke all on function public.public_registration_count() from public;
grant execute on function public.public_registration_count() to anon, authenticated;

create function public.init_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id,full_name,neighborhood,preferred_language,preferred_theme)
  values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''),nullif(new.raw_user_meta_data->>'neighborhood',''),
    case when new.raw_user_meta_data->>'preferred_language' = 'fr' then 'fr' else 'ar' end,
    case when new.raw_user_meta_data->>'preferred_theme' = 'dark' then 'dark' else 'light' end);
  insert into public.user_roles(user_id,role) values(new.id,'citizen');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.init_user();
revoke all on function public.init_user() from public;

create function public.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger profiles_updated before update on public.profiles for each row execute function public.touch_updated_at();
create trigger categories_updated before update on public.categories for each row execute function public.touch_updated_at();
create trigger comments_updated before update on public.comments for each row execute function public.touch_updated_at();
revoke all on function public.touch_updated_at() from public;

-- Prevent mass assignment of moderation fields even when an owner may update their report.
create function public.guard_report_update() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.primary_image_path is not null and split_part(new.primary_image_path,'/',1) <> new.user_id::text then raise exception 'Invalid image path'; end if;
  if not public.has_role('moderator') then
    if new.status is distinct from old.status or new.priority is distinct from old.priority
      or new.internal_note is distinct from old.internal_note or new.duplicate_of is distinct from old.duplicate_of
      or new.user_id is distinct from old.user_id or new.deleted_at is distinct from old.deleted_at then
      raise exception 'Not permitted to change moderation fields';
    end if;
    if old.status not in ('new','under_review') then raise exception 'Report can no longer be edited'; end if;
  end if;
  new.updated_at = now();
  return new;
end $$;
create trigger guard_report before update on public.reports for each row execute function public.guard_report_update();
revoke all on function public.guard_report_update() from public;
create function public.guard_report_insert() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.primary_image_path is not null and split_part(new.primary_image_path,'/',1) <> new.user_id::text then raise exception 'Invalid image path'; end if;
  return new;
end $$;
create trigger guard_report_new before insert on public.reports for each row execute function public.guard_report_insert();
revoke all on function public.guard_report_insert() from public;

create function public.log_report_change() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.report_status_history(report_id,new_status,changed_by,public_note)
      values(new.id,new.status,new.user_id,null);
  elsif old.status is distinct from new.status then
    insert into public.report_status_history(report_id,old_status,new_status,changed_by,public_note)
      values(new.id,old.status,new.status,auth.uid(),nullif(current_setting('app.public_note',true),''));
    insert into public.audit_logs(actor_id,action,entity_type,entity_id,metadata)
      values(auth.uid(),'status_change','report',new.id,jsonb_build_object('from',old.status,'to',new.status));
    insert into public.notifications(user_id,report_id,type,title,body)
      select distinct user_id,new.id,'status_changed','Report updated','The report status is now ' || new.status::text
      from (select new.user_id as user_id union select f.user_id from public.report_follows f where f.report_id=new.id) recipients
      where user_id is distinct from auth.uid();
  end if;
  return new;
end $$;
create trigger report_change after insert or update of status on public.reports for each row execute function public.log_report_change();
revoke all on function public.log_report_change() from public;

create function public.notify_comment() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications(user_id,report_id,type,title,body)
    select distinct user_id,new.report_id,'comment','New comment','A report you follow received a comment'
    from (select r.user_id from public.reports r where r.id=new.report_id
          union select f.user_id from public.report_follows f where f.report_id=new.report_id) recipients
    where user_id <> new.user_id;
  return new;
end $$;
create trigger on_comment after insert on public.comments for each row execute function public.notify_comment();
revoke all on function public.notify_comment() from public;

-- Atomic moderation RPC: update + explanation + history + audit in one transaction.
create function public.moderate_report(p_id uuid,p_status public.report_status,p_priority public.report_priority,p_note text default null,p_internal_note text default null,p_duplicate_of uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare previous public.report_status;
begin
  if not public.has_role('moderator') then raise exception 'Unauthorized'; end if;
  if p_status = 'rejected' and char_length(trim(coalesce(p_note,''))) < 5 then raise exception 'Rejection requires a reason'; end if;
  select status into previous from public.reports where id=p_id for update;
  perform set_config('app.public_note',coalesce(p_note,''),true);
  update public.reports set status=p_status, priority=p_priority, internal_note=p_internal_note, duplicate_of=p_duplicate_of where id=p_id;
  if not found then raise exception 'Report not found'; end if;
  if previous = p_status and nullif(trim(coalesce(p_note,'')),'') is not null then
    insert into public.notifications(user_id,report_id,type,title,body)
      select distinct user_id,p_id,'admin_update','Report updated',left(p_note,500)
      from (select r.user_id from public.reports r where r.id=p_id
            union select f.user_id from public.report_follows f where f.report_id=p_id) recipients
      where user_id is distinct from auth.uid();
  end if;
  insert into public.audit_logs(actor_id,action,entity_type,entity_id,metadata)
    values(auth.uid(),'moderation','report',p_id,jsonb_build_object('status',p_status,'note',p_note));
end $$;
revoke all on function public.moderate_report(uuid,public.report_status,public.report_priority,text,text,uuid) from public;
grant execute on function public.moderate_report(uuid,public.report_status,public.report_priority,text,text,uuid) to authenticated;

create function public.create_report(p_title text,p_category uuid,p_description text,p_location text,p_neighborhood text,p_lat double precision,p_lng double precision,p_image text,p_contact text)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare created uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  insert into public.reports(user_id,title,category_id,description,location_name,neighborhood,latitude,longitude,primary_image_path)
  values(auth.uid(),p_title,p_category,p_description,p_location,nullif(p_neighborhood,''),p_lat,p_lng,p_image)
  returning id into created;
  if nullif(trim(coalesce(p_contact,'')),'') is not null then
    insert into public.report_contacts(report_id,user_id,contact)
    values(created,auth.uid(),trim(p_contact));
  end if;
  return created;
end $$;
revoke all on function public.create_report(text,uuid,text,text,text,double precision,double precision,text,text) from public;
grant execute on function public.create_report(text,uuid,text,text,text,double precision,double precision,text,text) to authenticated;

create function public.report_private(p_id uuid)
returns table(internal_note text, duplicate_of uuid)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_role('moderator') then raise exception 'Unauthorized'; end if;
  return query select r.internal_note,r.duplicate_of from public.reports r where r.id=p_id;
end $$;
revoke all on function public.report_private(uuid) from public;
grant execute on function public.report_private(uuid) to authenticated;

create function public.ranked_reports(p_search text default null,p_category uuid default null,p_status public.report_status default null,p_area text default null,p_offset integer default 0,p_limit integer default 12)
returns table(report_id uuid,vote_count bigint,total_count bigint)
language sql stable security invoker set search_path = '' as $$
  select r.id,count(v.id)::bigint,count(*) over()::bigint
  from public.reports r left join public.votes v on v.report_id=r.id
  where r.deleted_at is null and r.status <> 'rejected'
    and (p_category is null or r.category_id=p_category)
    and (p_status is null or r.status=p_status)
    and (p_area is null or r.neighborhood ilike '%' || p_area || '%')
    and (p_search is null or r.title ilike '%' || p_search || '%' or r.description ilike '%' || p_search || '%')
  group by r.id,r.created_at
  order by count(v.id) desc,r.created_at desc
  limit greatest(1,least(p_limit,100)) offset greatest(p_offset,0)
$$;
revoke all on function public.ranked_reports(text,uuid,public.report_status,text,integer,integer) from public;
grant execute on function public.ranked_reports(text,uuid,public.report_status,text,integer,integer) to anon,authenticated;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.categories enable row level security;
alter table public.reports enable row level security;
alter table public.report_images enable row level security;
alter table public.report_contacts enable row level security;
alter table public.votes enable row level security;
alter table public.comments enable row level security;
alter table public.report_follows enable row level security;
alter table public.report_status_history enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.report_flags enable row level security;
alter table public.platform_settings enable row level security;

create policy "Profile self and moderators read" on public.profiles for select using (id=auth.uid() or public.has_role('moderator'));
create policy "Profile owner update" on public.profiles for update using (id=auth.uid()) with check (id=auth.uid());
create policy "Role self and admin read" on public.user_roles for select using (user_id=auth.uid() or public.has_role('admin'));
create policy "Role admin insert" on public.user_roles for insert with check (public.has_role('admin'));
create policy "Role admin update" on public.user_roles for update using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "Categories visible" on public.categories for select using (is_active or public.has_role('moderator'));
create policy "Categories admin insert" on public.categories for insert with check (public.has_role('admin'));
create policy "Categories admin update" on public.categories for update using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "Public reports and own reports" on public.reports for select using ((deleted_at is null and status <> 'rejected') or user_id=auth.uid() or public.has_role('moderator'));
create policy "Create report as self" on public.reports for insert with check (auth.uid()=user_id and status='new' and priority='normal' and deleted_at is null and internal_note is null and duplicate_of is null and exists(select 1 from public.categories where id=category_id and is_active));
create policy "Owner or moderator update" on public.reports for update using (user_id=auth.uid() or public.has_role('moderator')) with check (user_id=auth.uid() or public.has_role('moderator'));
create policy "Visible images" on public.report_images for select using (exists(select 1 from public.reports where id=report_id));
create policy "Owner images insert" on public.report_images for insert with check (exists(select 1 from public.reports where id=report_id and user_id=auth.uid()) and split_part(storage_path,'/',1)=auth.uid()::text);
create policy "Private contact owner or moderator" on public.report_contacts for select using (user_id=auth.uid() or public.has_role('moderator'));
create policy "Private contact insert" on public.report_contacts for insert with check (user_id=auth.uid() and exists(select 1 from public.reports where id=report_id and user_id=auth.uid()));
create policy "Visible votes" on public.votes for select using (exists(select 1 from public.reports where id=report_id));
create policy "Vote as self" on public.votes for insert with check (user_id=auth.uid() and exists(select 1 from public.reports where id=report_id and deleted_at is null and status <> 'rejected'));
create policy "Unvote self" on public.votes for delete using (user_id=auth.uid());
create policy "Visible comments" on public.comments for select using (deleted_at is null and exists(select 1 from public.reports where id=report_id));
create policy "Comment as self" on public.comments for insert with check (user_id=auth.uid() and deleted_at is null and exists(select 1 from public.reports where id=report_id and deleted_at is null and status <> 'rejected'));
create policy "Edit own comment" on public.comments for update using (user_id=auth.uid() or public.has_role('moderator')) with check (user_id=auth.uid() or public.has_role('moderator'));
create policy "Read own follows" on public.report_follows for select using (user_id=auth.uid());
create policy "Follow as self" on public.report_follows for insert with check (user_id=auth.uid() and exists(select 1 from public.reports where id=report_id and status <> 'rejected' and deleted_at is null));
create policy "Unfollow self" on public.report_follows for delete using (user_id=auth.uid());
create policy "Visible history" on public.report_status_history for select using (exists(select 1 from public.reports where id=report_id));
create policy "Read own notifications" on public.notifications for select using (user_id=auth.uid());
create policy "Update own notifications" on public.notifications for update using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy "Moderators read audit" on public.audit_logs for select using (public.has_role('moderator'));
create policy "Own flags and moderators read" on public.report_flags for select using (reporter_id=auth.uid() or public.has_role('moderator'));
create policy "Flag as self" on public.report_flags for insert with check (reporter_id=auth.uid() and status='pending' and exists(select 1 from public.reports where id=report_id));
create policy "Moderate flags" on public.report_flags for update using (public.has_role('moderator')) with check (public.has_role('moderator'));
create policy "Settings readable" on public.platform_settings for select using (key in ('platform_name','contact_email','default_language','default_theme','public_info') or public.has_role('admin'));
create policy "Settings admin insert" on public.platform_settings for insert with check (public.has_role('admin'));
create policy "Settings admin update" on public.platform_settings for update using (public.has_role('admin')) with check (public.has_role('admin'));

-- Column-level privileges prevent owner updates of administrative fields and forged notification/history data.
revoke select on public.reports from anon, authenticated;
grant select (id,user_id,category_id,title,description,location_name,neighborhood,latitude,longitude,status,priority,primary_image_path,created_at,updated_at,deleted_at) on public.reports to anon,authenticated;
revoke update on public.reports from authenticated;
grant update (title,description,location_name,neighborhood,latitude,longitude,primary_image_path) on public.reports to authenticated;
-- Moderator RPC is SECURITY DEFINER and can update all columns.
revoke update on public.notifications from authenticated;
grant update (is_read) on public.notifications to authenticated;
revoke update on public.comments from authenticated;
grant update (content,deleted_at) on public.comments to authenticated;
revoke update on public.profiles from authenticated;
grant update (full_name,avatar_path,neighborhood,preferred_language,preferred_theme) on public.profiles to authenticated;
revoke update on public.report_flags from authenticated;
grant update (status) on public.report_flags to authenticated;

insert into public.categories(name_ar,name_fr,icon) values
('الطرق والحفر','Routes et nids-de-poule','Construction'),
('النفايات والنظافة','Déchets et propreté','Trash2'),
('تسرب المياه','Fuites d’eau','Droplets'),
('الإنارة العمومية','Éclairage public','Lightbulb'),
('تصريف المياه','Drainage','Waves'),
('البنية التحتية','Infrastructures','Building2'),
('مشاكل أخرى','Autres problèmes','CircleHelp');
insert into public.platform_settings(key,value) values
('platform_name','"Balagh MRU"'),('contact_email','""'),('default_language','"ar"'),('default_theme','"light"'),('public_info','""');

create function public.audit_admin_write() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_logs(actor_id,action,entity_type,entity_id,metadata)
  values(auth.uid(),lower(tg_op),tg_table_name,(to_jsonb(new)->>'id')::uuid,
    jsonb_build_object('key',to_jsonb(new)->>'key'));
  return new;
end $$;
create trigger audit_category after insert or update on public.categories for each row execute function public.audit_admin_write();
create trigger audit_setting after update on public.platform_settings for each row execute function public.audit_admin_write();
create trigger audit_role after update on public.user_roles for each row execute function public.audit_admin_write();
create trigger audit_flag after update on public.report_flags for each row execute function public.audit_admin_write();
revoke all on function public.audit_admin_write() from public;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('report-images','report-images',true,5242880,array['image/jpeg','image/png','image/webp']),
       ('avatars','avatars',true,2097152,array['image/jpeg','image/png','image/webp']);
create policy "Public image access" on storage.objects for select using (bucket_id in ('report-images','avatars'));
create policy "Upload own report images" on storage.objects for insert to authenticated
  with check (bucket_id='report-images' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "Upload own avatar" on storage.objects for insert to authenticated
  with check (bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "Delete own uploads" on storage.objects for delete to authenticated
  using (bucket_id in ('report-images','avatars') and (storage.foldername(name))[1]=auth.uid()::text);

alter publication supabase_realtime add table public.reports;
alter publication supabase_realtime add table public.notifications;
alter publication supabase_realtime add table public.comments;
