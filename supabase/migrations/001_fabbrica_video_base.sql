-- Fabbrica Video: tabelle con prefisso fv_ (affiancate a DigiMenu, nessuna modifica alle sue tabelle)
-- Già applicata al progetto Supabase DIGIMENU il 2026-12-17.

create table public.fv_admin (
  user_id uuid primary key references auth.users(id) on delete cascade,
  creato_il timestamptz not null default now()
);

create or replace function public.fv_is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.fv_admin where user_id = auth.uid());
$$;
revoke all on function public.fv_is_admin() from public, anon;
grant execute on function public.fv_is_admin() to authenticated;

create table public.fv_video (
  id uuid primary key default gen_random_uuid(),
  titolo text not null,
  argomento text,
  fase text not null default 'idea' check (fase in (
    'idea','ricerca','copione','approvazione_copione','scene','voce','immagini',
    'montaggio','controllo','approvazione_finale','pronto','pubblicato','errore')),
  ricerca jsonb,
  copione text,
  frase_sule text,
  scene jsonb,
  short jsonb,
  metadati jsonb,   -- titolo YouTube, descrizione, tag, miniature
  output jsonb,     -- link ai file finali
  errore text,
  creato_il timestamptz not null default now(),
  aggiornato_il timestamptz not null default now()
);

create table public.fv_agente_lavoro (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.fv_video(id) on delete cascade,
  agente text not null check (agente in ('ricercatore','sceneggiatore','regista','voce','archivista','montatore','controllo')),
  ordine smallint not null,
  stato text not null default 'in_attesa' check (stato in ('in_attesa','al_lavoro','fatto','errore')),
  progresso smallint not null default 0 check (progresso between 0 and 100),
  iniziato_il timestamptz,
  finito_il timestamptz,
  output jsonb,
  errore text,
  unique (video_id, agente)
);

create table public.fv_registro (
  id bigint generated always as identity primary key,
  video_id uuid not null references public.fv_video(id) on delete cascade,
  agente text,
  livello text not null default 'info' check (livello in ('info','ok','avviso','errore')),
  messaggio text not null,
  creato_il timestamptz not null default now()
);
create index fv_registro_video_idx on public.fv_registro (video_id, creato_il desc);
create index fv_agente_lavoro_video_idx on public.fv_agente_lavoro (video_id);

create table public.fv_idee (
  id uuid primary key default gen_random_uuid(),
  titolo text not null,
  descrizione text,
  fonti jsonb,
  punteggio smallint,
  stato text not null default 'proposta' check (stato in ('proposta','approvata','scartata')),
  video_id uuid references public.fv_video(id) on delete set null,
  creato_il timestamptz not null default now()
);
create index fv_idee_video_idx on public.fv_idee (video_id);

create table public.fv_impostazioni (
  chiave text primary key,
  valore jsonb,
  aggiornato_il timestamptz not null default now()
);

create or replace function public.fv_tocca()
returns trigger language plpgsql set search_path = public as $$
begin new.aggiornato_il := now(); return new; end; $$;
create trigger fv_video_tocca before update on public.fv_video for each row execute function public.fv_tocca();
create trigger fv_impostazioni_tocca before update on public.fv_impostazioni for each row execute function public.fv_tocca();

create or replace function public.fv_crea_agenti()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.fv_agente_lavoro (video_id, agente, ordine) values
    (new.id,'ricercatore',1),(new.id,'sceneggiatore',2),(new.id,'regista',3),
    (new.id,'voce',4),(new.id,'archivista',5),(new.id,'montatore',6),(new.id,'controllo',7);
  return new;
end; $$;
revoke all on function public.fv_crea_agenti() from public, anon, authenticated;
create trigger fv_video_agenti after insert on public.fv_video for each row execute function public.fv_crea_agenti();

alter table public.fv_admin enable row level security;
alter table public.fv_video enable row level security;
alter table public.fv_agente_lavoro enable row level security;
alter table public.fv_registro enable row level security;
alter table public.fv_idee enable row level security;
alter table public.fv_impostazioni enable row level security;

create policy fv_admin_se_stesso on public.fv_admin for select to authenticated using (user_id = (select auth.uid()));
create policy fv_video_admin on public.fv_video for all to authenticated using ((select public.fv_is_admin())) with check ((select public.fv_is_admin()));
create policy fv_agente_admin on public.fv_agente_lavoro for all to authenticated using ((select public.fv_is_admin())) with check ((select public.fv_is_admin()));
create policy fv_registro_admin on public.fv_registro for select to authenticated using ((select public.fv_is_admin()));
create policy fv_idee_admin on public.fv_idee for all to authenticated using ((select public.fv_is_admin())) with check ((select public.fv_is_admin()));
create policy fv_impostazioni_admin on public.fv_impostazioni for all to authenticated using ((select public.fv_is_admin())) with check ((select public.fv_is_admin()));

alter publication supabase_realtime add table public.fv_video, public.fv_agente_lavoro, public.fv_registro, public.fv_idee;

insert into public.fv_impostazioni (chiave, valore) values
  ('canale', '{"lingua":"it","nicchia":"documentari su aziende, brand e imprenditori","principio":"VIDEOMAKER PROFESSIONISTI"}'),
  ('formato', '{"durata_min":12,"durata_max":18,"short_per_video":3,"video_a_settimana":2}'),
  ('voce', '{"provider":"elevenlabs","voice_id":null}');
