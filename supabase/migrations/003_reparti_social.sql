-- Reparti (YouTube, TikTok, Instagram), dipendenze tra agenti, pacchetti social, anteprime (applicata il 2026-12-17)

alter table public.fv_agenti
  add column reparto text not null default 'youtube' check (reparto in ('youtube','tiktok','instagram')),
  add column dipende_da text references public.fv_agenti(codice) on update cascade on delete set null;

-- catena YouTube: ognuno dipende dal precedente
update public.fv_agenti a set dipende_da = p.codice
from public.fv_agenti p
where a.reparto = 'youtube' and p.reparto = 'youtube' and p.ordine = a.ordine - 1;

insert into public.fv_agenti (codice, nome, ruolo, descrizione, colore, ordine, dove_gira, reparto, dipende_da) values
 ('tiktok_editor','Editor TikTok','Crea teaser e riassunti verticali','Dal video finito crea 2-3 clip verticali pensate per TikTok: gancio nel primo secondo, ritmo veloce, sottotitoli grandi, finale in sospeso che rimanda al video completo su YouTube. Mai lo stesso file degli altri social.','#25f4ee',8,'github','tiktok','controllo'),
 ('tiktok_copy','Copywriter TikTok','Scrive testi e hashtag','Scrive la didascalia, sceglie hashtag e suoni di tendenza e la chiamata all''azione verso il canale YouTube (link in bio).','#fe2c55',9,'claude','tiktok','tiktok_editor'),
 ('insta_editor','Editor Instagram','Crea Reel e caroselli','Crea Reel con un taglio diverso da TikTok (più curato, estetica da documentario) e un carosello di 5-7 immagini con i momenti chiave della storia.','#e1306c',10,'github','instagram','controllo'),
 ('insta_copy','Copywriter Instagram','Scrive didascalie e storie','Scrive didascalia, hashtag, testo delle Storie con sticker link e la chiamata all''azione verso YouTube.','#f77737',11,'claude','instagram','insta_editor');

alter table public.fv_video add column social jsonb;  -- pacchetti pronti per TikTok e Instagram

-- spazio privato per anteprime (fotogrammi, audio, clip brevi): solo l'admin legge, gli agenti scrivono con la service role
insert into storage.buckets (id, name, public, file_size_limit)
values ('anteprime', 'anteprime', false, 52428800)
on conflict (id) do nothing;

create policy fv_anteprime_admin_legge on storage.objects for select to authenticated
  using (bucket_id = 'anteprime' and (select public.fv_is_admin()));
