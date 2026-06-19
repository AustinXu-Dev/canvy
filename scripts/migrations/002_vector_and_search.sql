-- Resize embedding column to 1024 dims (Mistral mistral-embed)
alter table items alter column embedding type vector(1024);

-- Semantic search function for RAG
create or replace function match_items(
  query_embedding vector(1024),
  match_user_id   uuid,
  match_count     int default 5
)
returns table (
  id          uuid,
  title       text,
  description text,
  url         text,
  type        text,
  content     text,
  similarity  float
)
language sql stable as $$
  select
    id, title, description, url, type, content,
    1 - (embedding <=> query_embedding) as similarity
  from items
  where user_id = match_user_id
    and embedding is not null
  order by embedding <=> query_embedding
  limit match_count;
$$;
