import React, { useMemo } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { geoContains, geoInterpolate, geoMercator, geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import mondo from "world-atlas/countries-50m.json";
import { TEMA } from "../tema";
import { ease, useEntrata } from "./comuni";

type Punto = { nome: string; lat: number; lon: number; anno?: string };

const ZONE: Record<string, [[number, number], [number, number]]> = {
  italia: [[6, 36.3], [18.8, 47.2]],
  europa: [[-10, 36], [28, 58]],
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const paesi = (feature(mondo as any, (mondo as any).objects.countries) as any).features as any[];

export const Mappa: React.FC<{ zona: "italia" | "europa" | "mondo"; punti: Punto[]; percorso?: boolean }> = ({ zona, punti, percorso }) => {
  const f = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();

  const { pathPaesi, evidenziati, proj } = useMemo(() => {
    let proj;
    if (zona === "mondo") {
      proj = geoNaturalEarth1().fitExtent([[60, 60], [width - 60, height - 60]], { type: "Sphere" });
    } else {
      const [[x0, y0], [x1, y1]] = ZONE[zona];
      const box = { type: "Feature", geometry: { type: "MultiPoint", coordinates: [[x0, y0], [x1, y1]] } };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      proj = geoMercator().fitExtent([[80, 80], [width - 80, height - 80]], box as any);
    }
    const gp = geoPath(proj);
    const pathPaesi = paesi.map((p) => gp(p) ?? "");
    const evidenziati = paesi.map((p) => punti.some((pt) => geoContains(p, [pt.lon, pt.lat])));
    return { pathPaesi, evidenziati, proj };
  }, [zona, width, height, punti]);

  // camera: zoom lento verso il primo punto
  const [cx, cy] = proj([punti[0].lon, punti[0].lat]) as [number, number];
  const z = interpolate(f, [0, durationInFrames], [1, 1.12], { easing: ease });
  const terra = useEntrata(0, 20);

  // percorso animato tra i punti (arco geodetico campionato)
  const durPerc = durationInFrames * 0.55;
  const tPerc = interpolate(f, [18, 18 + durPerc], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const segmenti: string[] = [];
  if (percorso && punti.length > 1) {
    for (let i = 0; i < punti.length - 1; i++) {
      const tratto = Math.max(0, Math.min(1, tPerc * (punti.length - 1) - i));
      if (tratto <= 0) continue;
      const interp = geoInterpolate([punti[i].lon, punti[i].lat], [punti[i + 1].lon, punti[i + 1].lat]);
      const pts: string[] = [];
      const N = 60;
      for (let k = 0; k <= Math.floor(N * tratto); k++) {
        const [x, y] = proj(interp(k / N)) as [number, number];
        pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      }
      segmenti.push(pts.join(" "));
    }
  }

  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 50%, #1b2230 0%, #0a0d13 80%)` }}>
      <AbsoluteFill style={{ transform: `scale(${z})`, transformOrigin: `${cx}px ${cy}px`, opacity: terra }}>
        <svg width={width} height={height}>
          <defs>
            <filter id="bagliore" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="6" result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          {pathPaesi.map((d, i) => (
            <path key={i} d={d} fill={evidenziati[i] ? "#3a3222" : "#1c2230"} stroke={evidenziati[i] ? TEMA.accento : "rgba(200,210,230,0.18)"} strokeWidth={evidenziati[i] ? 1.6 : 0.7} />
          ))}
          {segmenti.map((s, i) => (
            <polyline key={i} points={s} fill="none" stroke={TEMA.accento} strokeWidth={4} strokeLinecap="round" strokeDasharray="1 10" filter="url(#bagliore)" />
          ))}
          {punti.map((pt, i) => {
            const [x, y] = proj([pt.lon, pt.lat]) as [number, number];
            const arrivo = percorso && punti.length > 1 ? 18 + (durPerc * i) / (punti.length - 1) : 14 + i * 10;
            const a = interpolate(f, [arrivo, arrivo + 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
            const pulse = ((f - arrivo) % 45) / 45;
            const s = 1 / z; // mantiene etichette di dimensione costante con lo zoom
            return (
              <g key={i} opacity={a} transform={`translate(${x},${y}) scale(${s})`}>
                {f > arrivo && <circle r={10 + pulse * 40} fill="none" stroke={TEMA.accento} strokeWidth={2} opacity={1 - pulse} />}
                <circle r={10 * a} fill={TEMA.accento} filter="url(#bagliore)" />
                <circle r={4} fill="#fff" />
                <g transform={`translate(24, -8)`}>
                  <text fontFamily={TEMA.fontTitolo} fontWeight={900} fontSize={46} fill={TEMA.testo} style={{ paintOrder: "stroke" }} stroke="rgba(0,0,0,0.6)" strokeWidth={6}>{pt.nome}</text>
                  {pt.anno && <text y={42} fontFamily={TEMA.fontTesto} fontWeight={600} fontSize={28} letterSpacing={4} fill={TEMA.accento} style={{ paintOrder: "stroke" }} stroke="rgba(0,0,0,0.6)" strokeWidth={5}>{pt.anno}</text>}
                </g>
              </g>
            );
          })}
        </svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
