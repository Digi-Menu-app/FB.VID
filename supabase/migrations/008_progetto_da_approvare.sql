-- Progetto da approvare: prima di spendere crediti la redazione prepara una scheda del video
-- (angolo, struttura, momenti forti, foto di esempio, costo stimato) e aspetta l'ok di Sule.
alter table public.fv_video drop constraint if exists fv_video_fase_check;
alter table public.fv_video add constraint fv_video_fase_check check (fase = any (array[
  'idea', 'progetto', 'approvazione_progetto', 'ricerca', 'copione', 'approvazione_copione', 'scene', 'voce', 'immagini',
  'immagini_da_capo', 'approvazione_storyboard', 'correzione', 'montaggio', 'in_montaggio', 'controllo',
  'approvazione_finale', 'pronto', 'pubblicato', 'scartato', 'errore'
]));
