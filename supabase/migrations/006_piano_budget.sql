-- Piano di montaggio salvato (scene finali con le loro immagini): permette correzioni di singole scene senza rifare tutto
alter table public.fv_video add column if not exists piano jsonb;
-- Tetto di spesa per video (dollari API Claude): oltre si ferma e chiede
insert into public.fv_impostazioni (chiave, valore) values ('budget', '{"usd_per_video": 4}'::jsonb)
on conflict (chiave) do nothing;

-- nuove fasi: storyboard da approvare, correzione di singole scene, immagini da capo
alter table public.fv_video drop constraint fv_video_fase_check;
alter table public.fv_video add constraint fv_video_fase_check check (fase = any (array['idea','ricerca','copione','approvazione_copione','scene','voce','immagini','immagini_da_capo','approvazione_storyboard','correzione','montaggio','controllo','approvazione_finale','pronto','pubblicato','errore']));
