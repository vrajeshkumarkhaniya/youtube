create extension if not exists pgcrypto;

-- Keep SECURITY DEFINER helpers out of the exposed public API schema.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;
create type public.app_role as enum ('owner','member');
create type public.agent_status as enum ('planned','ready','paused');
create type public.run_status as enum ('queued','running','succeeded','failed','cancelled');
create type public.video_status as enum ('draft','production','quality_check','private_uploaded','pending_approval','approved','rejected','published');
create type public.approval_decision as enum ('pending','approved','rejected','expired');

create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text, role public.app_role not null default 'member',
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create function private.handle_new_user() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,display_name,role) values(new.id,coalesce(new.raw_user_meta_data->>'display_name',''),'member') on conflict(id) do nothing;
 return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure private.handle_new_user();
revoke all on function private.handle_new_user() from public, anon, authenticated;
create function private.is_owner() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='owner');
$$;
revoke all on function private.is_owner() from public, anon;
grant execute on function private.is_owner() to authenticated;

create table public.agents (
 id uuid primary key default gen_random_uuid(),
 agent_key text not null unique check(agent_key in ('scripter','researcher','editor','pr_manager')),
 name text not null,purpose text not null,system_prompt text,
 status public.agent_status not null default 'planned',created_at timestamptz not null default now()
);
create table public.projects (
 id uuid primary key default gen_random_uuid(),title text not null,description text,
 status text not null default 'planning' check(status in ('planning','active','paused','completed','archived')),
 created_by uuid not null references public.profiles(id),created_at timestamptz not null default now()
);
create table public.agent_runs (
 id uuid primary key default gen_random_uuid(),agent_id uuid not null references public.agents(id),
 project_id uuid references public.projects(id) on delete set null,task_type text not null,
 input_data jsonb not null default '{}'::jsonb,output_data jsonb,
 status public.run_status not null default 'queued',created_by uuid not null references public.profiles(id),
 created_at timestamptz not null default now(),completed_at timestamptz
);
create table public.research_reports (
 id uuid primary key default gen_random_uuid(),agent_run_id uuid not null references public.agent_runs(id) on delete cascade,
 title text not null,findings jsonb not null default '[]'::jsonb,sources jsonb not null default '[]'::jsonb,
 confidence numeric(4,3) check(confidence between 0 and 1),observed_at timestamptz not null default now()
);
create table public.scripts (
 id uuid primary key default gen_random_uuid(),project_id uuid not null references public.projects(id) on delete cascade,
 version integer not null check(version>0),title text not null,content text not null,language text not null default 'hi',
 status text not null default 'draft' check(status in ('draft','review','approved','archived')),
 created_by uuid not null references public.profiles(id),created_at timestamptz not null default now(),unique(project_id,version)
);
create table public.assets (
 id uuid primary key default gen_random_uuid(),project_id uuid references public.projects(id) on delete cascade,
 asset_type text not null check(asset_type in ('image','audio','video','thumbnail','subtitle','document','other')),
 storage_path text not null,checksum_sha256 text,metadata jsonb not null default '{}'::jsonb,
 created_by uuid not null references public.profiles(id),created_at timestamptz not null default now()
);
create table public.videos (
 id uuid primary key default gen_random_uuid(),project_id uuid references public.projects(id) on delete set null,
 title text not null,description text,video_asset_id uuid references public.assets(id),thumbnail_asset_id uuid references public.assets(id),
 content_revision integer not null default 1,revision_sha256 text,youtube_video_id text unique,
 privacy_status text not null default 'private' check(privacy_status in ('private','unlisted','public')),
 production_status public.video_status not null default 'draft',made_for_kids boolean not null default true,
 created_by uuid not null references public.profiles(id),created_at timestamptz not null default now()
);
create table public.meetings (
 id uuid primary key default gen_random_uuid(),title text not null,
 status text not null default 'scheduled' check(status in ('scheduled','live','completed','cancelled')),
 transcript text,decisions jsonb not null default '[]'::jsonb,started_at timestamptz,ended_at timestamptz,
 created_by uuid not null references public.profiles(id),created_at timestamptz not null default now()
);
create table public.meeting_turns (
 id uuid primary key default gen_random_uuid(),meeting_id uuid not null references public.meetings(id) on delete cascade,
 agent_id uuid references public.agents(id),speaker_type text not null check(speaker_type in ('owner','agent','system')),
 turn_number integer not null check(turn_number>0),transcript text not null,created_at timestamptz not null default now(),
 unique(meeting_id,turn_number)
);
create table public.approvals (
 id uuid primary key default gen_random_uuid(),video_id uuid not null references public.videos(id) on delete cascade,
 revision integer not null,revision_sha256 text not null,decision public.approval_decision not null default 'pending',
 decision_note text,requested_at timestamptz not null default now(),decided_by uuid references public.profiles(id),decided_at timestamptz
);
create table public.integrations (
 id uuid primary key default gen_random_uuid(),provider text not null unique check(provider in ('ollama','youtube','telegram','livekit','supabase')),
 display_name text not null,status text not null default 'not_connected',secret_reference text,metadata jsonb not null default '{}'::jsonb
);
create table public.audit_logs (
 id bigint generated always as identity primary key,actor_type text not null check(actor_type in ('owner','agent','system')),
 actor_id text,action text not null,resource_type text not null,resource_id text,details jsonb not null default '{}'::jsonb,created_at timestamptz not null default now()
);

insert into public.agents(agent_key,name,purpose,status) values
('scripter','Scripter','Original Hindi stories, dialogue and scene breakdowns','ready'),
('researcher','Researcher','Evidence-backed trends and competitor research','ready'),
('editor','Editor','Visual prompts, animation, sound and quality review','planned'),
('pr_manager','PR Manager','Publishing calendar, channel strategy and owner reports','planned')
on conflict(agent_key) do nothing;

create index idx_projects_owner on public.projects(created_by,created_at desc);
create index idx_runs_status on public.agent_runs(status,created_at desc);
create index idx_scripts_project on public.scripts(project_id,version desc);
create index idx_videos_status on public.videos(production_status,created_at desc);
create index idx_approvals_video on public.approvals(video_id,decision);

alter table public.profiles enable row level security;
alter table public.agents enable row level security;
alter table public.projects enable row level security;
alter table public.agent_runs enable row level security;
alter table public.research_reports enable row level security;
alter table public.scripts enable row level security;
alter table public.assets enable row level security;
alter table public.videos enable row level security;
alter table public.meetings enable row level security;
alter table public.meeting_turns enable row level security;
alter table public.approvals enable row level security;
alter table public.integrations enable row level security;
alter table public.audit_logs enable row level security;

create policy "profile self or owner read" on public.profiles for select to authenticated using(id=(select auth.uid()) or private.is_owner());
create policy "owner agents all" on public.agents for all to authenticated using(private.is_owner()) with check(private.is_owner());
create policy "owner projects all" on public.projects for all to authenticated using(private.is_owner()) with check(private.is_owner());
create policy "owner runs all" on public.agent_runs for all to authenticated using(private.is_owner()) with check(private.is_owner());
create policy "owner research all" on public.research_reports for all to authenticated using(private.is_owner()) with check(private.is_owner());
create policy "owner scripts all" on public.scripts for all to authenticated using(private.is_owner()) with check(private.is_owner());
create policy "owner assets all" on public.assets for all to authenticated using(private.is_owner()) with check(private.is_owner());
create policy "owner videos all" on public.videos for all to authenticated using(private.is_owner()) with check(private.is_owner());
create policy "owner meetings all" on public.meetings for all to authenticated using(private.is_owner()) with check(private.is_owner());
create policy "owner turns all" on public.meeting_turns for all to authenticated using(private.is_owner()) with check(private.is_owner());
create policy "owner approvals all" on public.approvals for all to authenticated using(private.is_owner()) with check(private.is_owner());
create policy "owner integrations all" on public.integrations for all to authenticated using(private.is_owner()) with check(private.is_owner());
create policy "owner audit read" on public.audit_logs for select to authenticated using(private.is_owner());


-- Data API table privileges: authenticated users may reach these tables, but
-- the RLS policies above restrict data operations to the verified owner.
grant select on table public.profiles to authenticated;
grant select, insert, update, delete on table
  public.agents, public.projects, public.agent_runs, public.research_reports,
  public.scripts, public.assets, public.videos, public.meetings,
  public.meeting_turns, public.approvals, public.integrations
to authenticated;
grant select on table public.audit_logs to authenticated;
