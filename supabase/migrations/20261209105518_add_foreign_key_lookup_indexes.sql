-- Keep foreign-key lookups efficient as request and watchlist tables grow.
create index if not exists idx_movie_requests_user_id
  on public.movie_requests(user_id);

create index if not exists idx_topup_requests_user_id
  on public.topup_requests(user_id);

create index if not exists idx_watchlist_movie_id
  on public.watchlist(movie_id);
