-- Fresh personal project setup only. Inspect existing schemas before applying.
create table if not exists public.watchlist (
  user_id uuid primary key references auth.users(id) on delete cascade,
  coin_ids text[] not null default array[]::text[]
);
alter table public.watchlist enable row level security;
create policy "Read own watchlist" on public.watchlist for select to authenticated using ((select auth.uid()) = user_id);
create policy "Insert own watchlist" on public.watchlist for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Update own watchlist" on public.watchlist for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
