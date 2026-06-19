-- Enable pgvector extension
create extension if not exists vector;

-- Boards
create table boards (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users not null,
  name        text not null,
  description text,
  created_at  timestamptz default now(),
  updated_at  timestamptz default now()
);
alter table boards enable row level security;
create policy "users own boards" on boards for all using (auth.uid() = user_id);

-- Items
create table items (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references auth.users not null,
  board_id      uuid references boards on delete set null,
  type          text not null check (type in ('link','idea','book','place','note')),
  title         text,
  description   text,
  url           text,
  image_url     text,
  favicon_url   text,
  source_domain text,
  raw_metadata  jsonb,
  content       text,
  embedding     vector(1536),
  position_x    float default 100,
  position_y    float default 100,
  width         float default 280,
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);
alter table items enable row level security;
create policy "users own items" on items for all using (auth.uid() = user_id);

-- Edges
create table edges (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users not null,
  board_id    uuid references boards on delete cascade,
  source_id   uuid references items on delete cascade not null,
  target_id   uuid references items on delete cascade not null,
  label       text,
  created_at  timestamptz default now()
);
alter table edges enable row level security;
create policy "users own edges" on edges for all using (auth.uid() = user_id);

-- AI messages
create table ai_messages (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users not null,
  board_id    uuid references boards on delete cascade,
  role        text not null check (role in ('user','assistant')),
  content     text not null,
  created_at  timestamptz default now()
);
alter table ai_messages enable row level security;
create policy "users own ai_messages" on ai_messages for all using (auth.uid() = user_id);

-- Updated_at trigger
create or replace function handle_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger boards_updated_at before update on boards for each row execute function handle_updated_at();
create trigger items_updated_at before update on items for each row execute function handle_updated_at();
