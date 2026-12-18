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

  const { pathPaesi, evidenziati, proj, lati } = useMemo(() => {
    let proj;
    if (zona === "mondo") {
      proj = geoNaturalEarth1().fitExtent([[60, 60], [width - 60, height - 60]], { type: "Sphere" });
    } else {
      let [[x0, y0], [x1, y1]] = ZONE[zona];
      // inquadra i punti (con margine), così non si ammucchiano; mai più stretto di ~6 gradi
      if (punti.length >= 2) {
        const lons = punti.map((p) => p.lon), lats = punti.map((p) => p.lat);
        let a0 = Math.min(...lons), a1 = Math.max(...lons), b0 = Math.min(...lats), b1 = Math.max(...lats);
        const cxp = (a0 + a1) / 2, cyp = (b0 + b1) / 2, sx = Math.max(6, (a1 - a0) * 1.6), sy = Math.max(4, (b1 - b0) * 1.6);
        [[x0, y0], [x1, y1]] = [[cxp - sx / 2, cyp - sy / 2], [cxp + sx / 2, cyp + sy / 2]];
      }
      const box = { type: "Feature", geometry: { type: "MultiPoint", coordinates: [[x0, y0], [x1, y1]] } };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      proj = geoMercator().fitExtent([[220, 150], [width - 220, height - 150]], box as any);
    }
    const gp = geoPath(proj);
    const pathPaesi = paesi.map((p) => gp(p) ?? "");
    const evidenziati = paesi.map((p) => punti.some((pt) => geoContains(p, [pt.lon, pt.lat])));
    // etichette senza sovrapposizioni: per ogni punto si prova destra, sinistra, sopra, sotto
    const scatole: [number, number, number, number][] = [];
    const lati = punti.map((pt) => {
      const [x, y] = proj([pt.lon, pt.lat]) as [number, number];
      const w = pt.nome.length * 27 + 30, h = pt.anno ? 90 : 58;
      const prove: [string, number, number][] = [["dx", x + 24, y - 44], ["sx", x - 24 - w, y - 44], ["su", x - w / 2, y - 30 - h], ["giu", x - w / 2, y + 30]];
      for (const [lato, bx, by] of prove) {
        const ok = scatole.every(([qx, qy, qw, qh]) => bx + w < qx || qx + qw < bx || by + h < qy || qy + qh < by) && bx > 40 && bx + w < width - 40;
        if (ok) { scatole.push([bx, by, w, h]); return lato; }
      }
      scatole.push([x + 24, y - 44, w, h]); return "dx";
    });
    return { pathPaesi, evidenziati, proj, lati };
  }, [zona, width, height, punti]);

  // camera: zoom lento verso il primo punto
  const [cx, cy] = proj([punti[0].lon, punti[0].lat]) as [number, number];
  const z = interpolate(f, [0, durationInFrames], [0.96, 1.08], { easing: ease });
  const terra = useEntrata(0, 20);

  // percorso animato tra i punti (arco geodetico campionato)
  const durPerc = Math.max(2, durationInFrames * 0.55);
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
      <AbsoluteFill style={{ transform: `scale(${z})`, transformOrigin: `${(cx + width / 2) / 2}px ${(cy + height / 2) / 2}px`, opacity: terra }}>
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
                <g transform={lati[i] === "sx" ? "translate(-24, -8)" : lati[i] === "su" ? "translate(0, -70)" : lati[i] === "giu" ? "translate(0, 66)" : "translate(24, -8)"}>
                  <text textAnchor={lati[i] === "sx" ? "end" : lati[i] === "dx" ? "start" : "middle"} fontFamily={TEMA.fontTitolo} fontWeight={900} fontSize={46} fill={TEMA.testo} style={{ paintOrder: "stroke" }} stroke="rgba(0,0,0,0.6)" strokeWidth={6}>{pt.nome}</text>
                  {pt.anno && <text textAnchor={lati[i] === "sx" ? "end" : lati[i] === "dx" ? "start" : "middle"} y={42} fontFamily={TEMA.fontTesto} fontWeight={600} fontSize={28} letterSpacing={4} fill={TEMA.accento} style={{ paintOrder: "stroke" }} stroke="rgba(0,0,0,0.6)" strokeWidth={5}>{pt.anno}</text>}
                </g>
              </g>
            );
          })}
        </svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
