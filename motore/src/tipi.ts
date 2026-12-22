// Il "file di scene" che scrive l'agente Regista. Ogni video = un JSON con questa forma.

export type Parola = { w: string; t: number }; // t = secondo di inizio (dal timing della voce)

type Base = {
  durata: number; // secondi
  voce?: string; // testo parlato (diventa sottotitolo)
  parole?: Parola[]; // timing parola per parola (da ElevenLabs), opzionale
  audio?: string; // file voce della scena, es. "voce/s01.mp3"
  durataAudio?: number; // secondi di parlato (per abbassare la musica sotto la voce)
  sfondo?: string; // immagine di contesto (sfocata) dietro le grafiche: la foto più vicina nel racconto
};

export type Scena = Base &
  (
    | { tipo: "intro"; titolo: string; sottotitolo?: string }
    | { tipo: "capitolo"; numero: number; titolo: string }
    | {
        tipo: "foto";
        src: string;
        movimento?: "zoom-in" | "zoom-out" | "pan-sx" | "pan-dx";
        didascalia?: string; // es. "Alba, anni '40"
        nome?: string; // lower third
        ruolo?: string;
        fuoco?: { x: number; y: number }; // punto da tenere in quadro (0-1), scelto dal Photo Editor
        layout?: "pieno" | "ritratto"; // ritratto: foto verticale incorniciata su sfondo sfocato
        video?: string; // filmato (b-roll) al posto della foto ferma
        dettaglio?: boolean; // particolare ingrandito di una foto già usata
        primoPiano?: string; // soggetto scontornato (profondità 2.5D)
        piano?: string; // sfondo ricostruito dietro al soggetto
        titolo_schermo?: string; // frase che si capisce senza audio (riempie il lato del ritratto)
      }
    | { tipo: "timeline"; titolo?: string; eventi: { anno: string; testo: string }[] }
    | {
        tipo: "mappa";
        zona: "italia" | "europa" | "mondo";
        punti: { nome: string; lat: number; lon: number; anno?: string }[];
        percorso?: boolean;
      }
    | {
        tipo: "giornale";
        testata: string;
        data: string;
        titolo: string;
        sottotitolo?: string;
        ricostruzione?: boolean;
      }
    | { tipo: "numero"; valore: number; prefisso?: string; suffisso?: string; etichetta: string; separatore?: boolean }
    | { tipo: "citazione"; testo: string; autore?: string; virgolette?: boolean }
  );

export type Video = {
  titolo: string;
  formato?: "orizzontale" | "verticale";
  musica?: string;
  musiche?: { src: string; da: number; a: number }[]; // una traccia per atto, in secondi
  gancio?: string; // Short/Reel: frase gancio fissa in alto per tutta la durata
  sigla?: boolean; // video lungo: sigla del canale all'inizio e chiusura con spazio per la schermata finale di YouTube
  scene: Scena[];
};
