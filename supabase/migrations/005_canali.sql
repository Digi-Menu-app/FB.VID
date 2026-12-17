-- Canali: lo stesso sistema di agenti lavora per più canali (applicata il 2026-12-17)
create table public.fv_canali (
  id uuid primary key default gen_random_uuid(),
  nome text not null, handle text, nicchia text not null, lingua text not null default 'it',
  stato text not null default 'in_pausa' check (stato in ('attivo','in_pausa')),
  monetizzato boolean not null default false, voice_id text,
  colore text not null default '#d4a24c' check (colore ~ '^#[0-9a-fA-F]{6}$'),
  descrizione text, manuale jsonb not null default '[]'::jsonb, note text,
  ordine smallint not null default 1, creato_il timestamptz not null default now()
);
alter table public.fv_canali enable row level security;
create policy fv_canali_admin on public.fv_canali for all to authenticated using ((select public.fv_is_admin())) with check ((select public.fv_is_admin()));
alter table public.fv_video add column canale_id uuid references public.fv_canali(id) on delete set null;
create index fv_video_canale_idx on public.fv_video (canale_id);
alter publication supabase_realtime add table public.fv_canali;
-- dati iniziali: BOOM!SUCCESS (attivo), VIP Scoop e News.Zone e SCOOP & NEWS EXPRESS (in pausa)
