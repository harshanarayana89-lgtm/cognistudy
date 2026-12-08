-- CogniStudy v2 — CBSE Class 9 Learning Platform & Admin Panel Schema
-- Run this in Supabase SQL Editor (Project -> SQL Editor -> New Query)

create extension if not exists "pgcrypto";

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  full_name text not null,
  avatar_url text default 'preset:dna',
  role text not null default 'student' check (role in ('student', 'admin')),
  grade integer not null default 9 check (grade between 6 and 10),
  section text not null default 'Board Mastery',
  xp integer not null default 0,
  level integer not null default 1,
  streak_days integer not null default 1,
  is_blocked boolean not null default false,
  blocked_reason text,
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Trigger to create a profile row automatically when a user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_name text;
  raw_username text;
begin
  raw_name := coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1), 'Student');
  raw_username := coalesce(
    nullif(new.raw_user_meta_data->>'username', ''),
    regexp_replace(lower(split_part(new.email, '@', 1)), '[^a-z0-9_]', '', 'g') || '_' || substr(new.id::text, 1, 4)
  );
  insert into public.profiles (id, username, full_name, avatar_url, role, grade, section)
  values (
    new.id,
    raw_username,
    raw_name,
    coalesce(new.raw_user_meta_data->>'avatar_url', 'preset:dna'),
    'student',
    coalesce((new.raw_user_meta_data->>'grade')::integer, 9),
    coalesce(new.raw_user_meta_data->>'section', 'Board Mastery')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. CURRICULUM TABLES
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text not null default '',
  accent_color text not null default 'indigo',
  icon text not null default 'book',
  sort_order integer not null default 0
);

create table if not exists public.chapters (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  grade integer not null default 9 check (grade between 6 and 10),
  slug text not null,
  chapter_number integer not null,
  title text not null,
  summary text not null default '',
  boss_name text not null default 'Chapter Guardian',
  boss_title text not null default 'Master of Concepts',
  concept_notes jsonb not null default '[]'::jsonb,
  is_published boolean not null default true,
  sort_order integer not null default 0,
  unique (subject_id, slug)
);

create table if not exists public.flashcards (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  front text not null,
  back text not null,
  tag text not null default 'Key Idea',
  created_at timestamptz not null default now()
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  prompt text not null,
  options jsonb not null,
  correct_index integer not null check (correct_index >= 0 and correct_index <= 3),
  explanation text not null,
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  question_type text not null default 'mcq' check (question_type in ('mcq', 'assertion', 'case')),
  is_boss_question boolean not null default false,
  created_at timestamptz not null default now()
);

-- 3. STUDENT PROGRESS, ATTEMPTS & GAMIFICATION
create table if not exists public.chapter_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  concepts_done boolean not null default false,
  flashcards_mastered integer not null default 0,
  best_quiz_score integer not null default 0,
  boss_defeated boolean not null default false,
  mastery_pct integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (user_id, chapter_id)
);

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  chapter_id uuid references public.chapters(id) on delete set null,
  subject_id uuid references public.subjects(id) on delete set null,
  mode text not null check (mode in ('practice', 'boss', 'mock', 'duel')),
  score integer not null,
  total integer not null,
  xp_earned integer not null default 0,
  duration_sec integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.duels (
  id uuid primary key default gen_random_uuid(),
  challenger_id uuid not null references public.profiles(id) on delete cascade,
  opponent_id uuid references public.profiles(id) on delete set null,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  question_ids jsonb not null default '[]'::jsonb,
  challenger_score integer,
  opponent_score integer,
  status text not null default 'pending' check (status in ('pending', 'completed')),
  winner_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.badges (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  title text not null,
  description text not null,
  icon text not null default 'trophy'
);

create table if not exists public.user_badges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  badge_code text not null references public.badges(code) on delete cascade,
  earned_at timestamptz not null default now(),
  unique (user_id, badge_code)
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  created_by uuid references public.profiles(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4. ROW LEVEL SECURITY
alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.chapters enable row level security;
alter table public.flashcards enable row level security;
alter table public.questions enable row level security;
alter table public.chapter_progress enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.duels enable row level security;
alter table public.badges enable row level security;
alter table public.user_badges enable row level security;
alter table public.announcements enable row level security;

-- Profiles policies
create policy "Authenticated users can view profiles for leaderboard"
  on public.profiles for select to authenticated using (true);

create policy "Users can update own non-role profile fields"
  on public.profiles for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id and role = (select role from public.profiles where id = auth.uid()));

create policy "Admins can update any profile"
  on public.profiles for update to authenticated
  using (public.is_admin());

create policy "Admins can delete profiles"
  on public.profiles for delete to authenticated
  using (public.is_admin());

-- Curriculum read/write policies
create policy "Anyone signed in can read subjects"
  on public.subjects for select to authenticated using (true);
create policy "Admins manage subjects"
  on public.subjects for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Anyone signed in can read published chapters"
  on public.chapters for select to authenticated using (is_published or public.is_admin());
create policy "Admins manage chapters"
  on public.chapters for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Anyone signed in can read flashcards"
  on public.flashcards for select to authenticated using (true);
create policy "Admins manage flashcards"
  on public.flashcards for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Anyone signed in can read questions"
  on public.questions for select to authenticated using (true);
create policy "Admins manage questions"
  on public.questions for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Progress & Attempts policies
create policy "Students read own progress or admin reads all"
  on public.chapter_progress for select to authenticated
  using (auth.uid() = user_id or public.is_admin());

create policy "Students upsert own progress"
  on public.chapter_progress for insert to authenticated
  with check (auth.uid() = user_id);

create policy "Students update own progress"
  on public.chapter_progress for update to authenticated
  using (auth.uid() = user_id);

create policy "Students read own attempts or admin reads all"
  on public.quiz_attempts for select to authenticated
  using (auth.uid() = user_id or public.is_admin());

create policy "Students insert own attempts"
  on public.quiz_attempts for insert to authenticated
  with check (auth.uid() = user_id);

-- Duels policies
create policy "Students read relevant duels or admin reads all"
  on public.duels for select to authenticated
  using (auth.uid() = challenger_id or auth.uid() = opponent_id or opponent_id is null or public.is_admin());

create policy "Students create duels"
  on public.duels for insert to authenticated
  with check (auth.uid() = challenger_id);

create policy "Participants update duels"
  on public.duels for update to authenticated
  using (auth.uid() = challenger_id or auth.uid() = opponent_id or opponent_id is null);

-- Badges & Announcements
create policy "Read badges" on public.badges for select to authenticated using (true);
create policy "Read user badges" on public.user_badges for select to authenticated using (true);
create policy "Earn own badges" on public.user_badges for insert to authenticated with check (auth.uid() = user_id);

create policy "Read active announcements" on public.announcements for select to authenticated
  using (is_active or public.is_admin());
create policy "Admins manage announcements" on public.announcements for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
