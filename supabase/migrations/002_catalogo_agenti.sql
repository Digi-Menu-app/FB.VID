-- Catalogo agenti espandibile (applicata il 2026-12-17)
create table public.fv_agenti (
  codice text primary key check (codice ~ '^[a-z][a-z0-9_]{1,40}$'),
  nome text not null,
  ruolo text not null,
  descrizione text,
  colore text not null default '#d4a24c' check (colore ~ '^#[0-9a-fA-F]{6}$'),
  ordine smallint not null,
  dove_gira text not null default 'github' check (dove_gira in ('claude','github','manuale')),
  attivo boolean not null default true,
  creato_il timestamptz not null default now()
);

insert into public.fv_agenti (codice, nome, ruolo, descrizione, colore, ordine, dove_gira) values
 ('ricercatore','Ricercatore','Trova la storia e le fonti','Cerca fonti affidabili, date, luoghi e persone. Verifica che la storia sia vera e prepara un dossier per lo Sceneggiatore.','#5b9bd5',1,'claude'),
 ('sceneggiatore','Sceneggiatore','Scrive il copione','Trasforma il dossier in un copione da 12-18 minuti: gancio nei primi 30 secondi, tre atti, domande aperte che tengono lo spettatore.','#c77dba',2,'claude'),
 ('regista','Regista','Decide cosa si vede','Divide il copione in scene: foto, mappe, timeline, giornali, musica ed effetti. Sceglie i momenti migliori per gli Short.','#d4a24c',3,'claude'),
 ('voce','Voce','Registra la narrazione','Genera la voce del narratore con ElevenLabs e il tempo di ogni parola per i sottotitoli.','#e07b53',4,'github'),
 ('archivista','Archivista','Cerca immagini e filmati','Per ogni scena trova e scarica foto e filmati da Pexels e Wikimedia Commons, controllando le licenze.','#5fb37a',5,'github'),
 ('montatore','Montatore','Monta il video','Con il motore Remotion monta video lungo, Short e miniature: grafiche, movimenti di camera, sottotitoli, musica.','#7c8cf0',6,'github'),
 ('controllo','Controllo qualità','Verifica tutto','Riguarda il video: immagini coerenti con la voce, date e nomi corretti, sottotitoli puliti. Se trova errori lo rimanda al Montatore.','#4fb8b0',7,'claude');

alter table public.fv_agente_lavoro drop constraint if exists fv_agente_lavoro_agente_check;
alter table public.fv_agente_lavoro
  add constraint fv_agente_lavoro_agente_fkey foreign key (agente) references public.fv_agenti(codice) on update cascade;

create or replace function public.fv_crea_agenti()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.fv_agente_lavoro (video_id, agente, ordine)
  select new.id, a.codice, a.ordine from public.fv_agenti a where a.attivo order by a.ordine;
  return new;
end; $$;

alter table public.fv_agenti enable row level security;
create policy fv_agenti_admin on public.fv_agenti for all to authenticated using ((select public.fv_is_admin())) with check ((select public.fv_is_admin()));
alter publication supabase_realtime add table public.fv_agenti;
