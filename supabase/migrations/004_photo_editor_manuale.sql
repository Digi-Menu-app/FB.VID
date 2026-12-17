-- Photo Editor nella catena YouTube e Manuale di stile iniziale (applicata il 2026-12-17)
update public.fv_agenti set ordine = ordine + 1 where ordine >= 6;
insert into public.fv_agenti (codice, nome, ruolo, descrizione, colore, ordine, dove_gira, reparto, dipende_da) values
 ('photo_editor','Photo Editor','Sceglie solo immagini giuste','Guarda ogni immagine candidata con la visione di Claude: controlla che mostri davvero la persona, il luogo e l''epoca di cui parla la voce, valuta la qualità e sceglie il punto da tenere in quadro. Scarta tutto ciò che è generico o sbagliato.','#e8c36a',6,'claude','youtube','archivista');
update public.fv_agenti set dipende_da = 'photo_editor' where codice = 'montatore';
-- il manuale di stile vive in fv_impostazioni, chiave 'manuale' (valore.regole = elenco di regole lette da ogni agente)
