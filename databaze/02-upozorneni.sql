-- Upozornění do telefonů: nová novinka zazvoní na funkci „upozorneni“, ta ji rozešle
create extension if not exists pg_net;
alter table bingo.novinky add column poslano boolean not null default false;
create index on bingo.novinky(id) where not poslano;
create table bingo.tajne(klic text primary key, hodnota text not null);
alter table bingo.tajne enable row level security;
revoke all on bingo.tajne from public;
create function bingo.zazvon() returns trigger language plpgsql security definer set search_path='' as $$
begin
  perform net.http_post(url:='https://gpfdbddpmaqehdhypwbd.supabase.co/functions/v1/upozorneni',body:='{}'::jsonb);
  return null;
exception when others then return null;
end $$;
revoke execute on function bingo.zazvon() from public;
create trigger zazvon after insert on bingo.novinky for each statement execute function bingo.zazvon();
