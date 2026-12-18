-- REDAZIONE AUTOMATICA: lo scout trova storie, gli agenti producono da soli fino al video montato,
-- con un magazzino massimo e un tetto di spesa mensile. Sule approva o scarta.

-- idee: canale, motivazione, da chi arriva, stati nuovi
alter table public.fv_idee add column if not exists canale_id uuid references public.fv_canali(id) on delete cascade;
alter table public.fv_idee add column if not exists motivo text;
alter table public.fv_idee add column if not exists origine text not null default 'sule';
alter table public.fv_idee drop constraint if exists fv_idee_stato_check;
alter table public.fv_idee add constraint fv_idee_stato_check check (stato = any (array['proposta','approvata','in_produzione','fatta','scartata']));

-- video: prodotto in automatico? (salta le approvazioni intermedie) + stato "scartato"
alter table public.fv_video add column if not exists automatico boolean not null default false;
alter table public.fv_video drop constraint if exists fv_video_fase_check;
alter table public.fv_video add constraint fv_video_fase_check check (fase = any (array['idea','ricerca','copione','approvazione_copione','scene','voce','immagini','immagini_da_capo','approvazione_storyboard','correzione','montaggio','controllo','approvazione_finale','pronto','pubblicato','scartato','errore']));

-- spese: ogni giro degli agenti registra quanto ha speso (per il tetto mensile)
create table if not exists public.fv_spese (
  id uuid primary key default gen_random_uuid(),
  video_id uuid references public.fv_video(id) on delete set null,
  voce text not null,            -- es. 'claude'
  usd numeric(8,3) not null default 0,
  nota text,
  creato_il timestamptz not null default now()
);
alter table public.fv_spese enable row level security;
drop policy if exists fv_spese_admin on public.fv_spese;
create policy fv_spese_admin on public.fv_spese for all using ((select public.fv_is_admin())) with check ((select public.fv_is_admin()));

-- notifiche sul telefono (web push): un abbonamento per dispositivo
create table if not exists public.fv_notifiche (
  id uuid primary key default gen_random_uuid(),
  endpoint text unique not null,
  chiavi jsonb not null,
  dispositivo text,
  creato_il timestamptz not null default now()
);
alter table public.fv_notifiche enable row level security;
drop policy if exists fv_notifiche_admin on public.fv_notifiche;
create policy fv_notifiche_admin on public.fv_notifiche for all using ((select public.fv_is_admin())) with check ((select public.fv_is_admin()));

-- impostazioni della redazione automatica
insert into public.fv_impostazioni (chiave, valore) values
  ('redazione', '{"attiva": true, "magazzino": 3, "budget_mese_usd": 20, "idee_minime": 5}'::jsonb)
on conflict (chiave) do nothing;

-- segreti generati dai server (chiave privata delle notifiche): RLS senza policy = solo la service key degli agenti
create table if not exists public.fv_segreti (
  chiave text primary key,
  valore text not null,
  creato_il timestamptz not null default now()
);
alter table public.fv_segreti enable row level security;
revoke all on public.fv_segreti from anon, authenticated;

-- montaggio su una linea separata: il video resta "in_montaggio" mentre i server lo montano, intanto gli agenti lavorano al successivo
alter table public.fv_video drop constraint if exists fv_video_fase_check;
alter table public.fv_video add constraint fv_video_fase_check check (fase = any (array['idea','ricerca','copione','approvazione_copione','scene','voce','immagini','immagini_da_capo','approvazione_storyboard','correzione','montaggio','in_montaggio','controllo','approvazione_finale','pronto','pubblicato','scartato','errore']));
