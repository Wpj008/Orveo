import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Polyline, Circle, Rect, G, Text as SvgText } from 'react-native-svg';
import { useTheme } from './ui';
import { num } from './format';

// Compactage des grands nombres : 1234 -> 1,2k ; 12345 -> 12k
export const court = (n: number): string => {
  const a = Math.abs(n);
  if (a >= 10000) return `${Math.round(n / 1000)}k`;
  if (a >= 1000) return `${num(Math.round((n / 1000) * 10) / 10).replace(',0', '')}k`;
  return num(Math.round(n));
};

export function Courbes({
  series, hauteur = 140, etiquettes,
}: {
  series: Array<{ nom: string; couleur: string; valeurs: number[] }>;
  hauteur?: number;
  etiquettes?: string[];
}) {
  const c = useTheme();
  const W = 320;
  const H = hauteur;
  const pad = { g: 34, d: 6, h: 12, b: 18 };
  const max = Math.max(1, ...series.flatMap((s) => s.valeurs));
  const nb = Math.max(1, series[0]?.valeurs.length ?? 1);
  const x = (i: number) => pad.g + (i * (W - pad.g - pad.d)) / Math.max(1, nb - 1);
  const y = (v: number) => pad.h + (1 - v / max) * (H - pad.h - pad.b);

  const ticks = [0, max / 2, max];

  return (
    <View>
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        {ticks.map((t, i) => (
          <G key={i}>
            <SvgText x={pad.g - 4} y={y(t) + 3} fontSize={8} fill={c.texteSecond} textAnchor="end">{court(t)}</SvgText>
            <Rect x={pad.g} y={y(t)} width={W - pad.g - pad.d} height={0.5} fill={c.bordure} />
          </G>
        ))}
        {series.map((s, si) => (
          <Polyline
            key={si}
            points={s.valeurs.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
            fill="none"
            stroke={s.couleur}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
      </Svg>
      {etiquettes ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: pad.g, paddingRight: pad.d }}>
          {etiquettes.map((e, i) => (
            <Text key={i} style={[st.etiq, { color: c.texteSecond }]}>{e}</Text>
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 14, marginTop: 6 }}>
        {series.map((s) => (
          <View key={s.nom} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: s.couleur }} />
            <Text style={{ fontSize: 11, color: c.texteSecond }}>{s.nom}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function Barres({
  groupes, etiquettes, couleurs,
}: {
  groupes: Array<{ nom: string; valeurs: number[] }>;
  etiquettes: string[];
  couleurs: string[];
}) {
  const c = useTheme();
  const W = 320;
  const H = 150;
  const pad = { g: 34, d: 6, h: 12, b: 18 };
  const max = Math.max(1, ...groupes.flatMap((g) => g.valeurs));
  const nb = Math.max(1, etiquettes.length);
  const bw = (W - pad.g - pad.d) / nb;
  const y = (v: number) => pad.h + (1 - v / max) * (H - pad.h - pad.b);

  return (
    <View>
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        {[0, max / 2, max].map((t, i) => (
          <G key={i}>
            <SvgText x={pad.g - 4} y={y(t) + 3} fontSize={8} fill={c.texteSecond} textAnchor="end">{court(t)}</SvgText>
            <Rect x={pad.g} y={y(t)} width={W - pad.g - pad.d} height={0.5} fill={c.bordure} />
          </G>
        ))}
        {groupes.map((g) =>
          g.valeurs.map((v, vi) => {
            const i = groupes.indexOf(g);
            const largeur = (bw - 8) / g.valeurs.length;
            const xx = pad.g + i * bw + 4 + vi * largeur;
            const hh = Math.max(1, H - pad.b - y(v));
            return <Rect key={`${i}-${vi}`} x={xx} y={y(v)} width={Math.max(2, largeur - 1)} height={hh} fill={couleurs[vi]} rx={2} />;
          })
        )}
      </Svg>
      <View style={{ flexDirection: 'row', paddingLeft: pad.g }}>
        {etiquettes.map((e, i) => (
          <Text key={i} style={[st.etiq, { color: c.texteSecond, width: bw, textAlign: 'center' }]}>{e}</Text>
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 14, marginTop: 6 }}>
        {groupes.map((g, gi) => (
          <View key={g.nom} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: couleurs[gi] }} />
            <Text style={{ fontSize: 11, color: c.texteSecond }}>{g.nom}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function Anneau({
  parts, taille = 150, epaisseur = 22, centre,
}: {
  parts: Array<{ nom: string; valeur: number; couleur: string }>;
  taille?: number; epaisseur?: number; centre?: string;
}) {
  const c = useTheme();
  const total = parts.reduce((s, p) => s + p.valeur, 0);
  const R = (taille - epaisseur) / 2;
  const C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: taille, height: taille }}>
        <Svg width={taille} height={taille}>
          <Circle cx={taille / 2} cy={taille / 2} r={R} stroke={c.entree} strokeWidth={epaisseur} fill="none" />
          {total > 0 && parts.map((p, i) => {
            const frac = p.valeur / total;
            const dash = frac * C;
            const el = (
              <Circle
                key={i}
                cx={taille / 2}
                cy={taille / 2}
                r={R}
                stroke={p.couleur}
                strokeWidth={epaisseur}
                fill="none"
                strokeDasharray={`${dash} ${C - dash}`}
                strokeDashoffset={-acc * C}
                transform={`rotate(-90 ${taille / 2} ${taille / 2})`}
                strokeLinecap="butt"
              />
            );
            acc += frac;
            return el;
          })}
        </Svg>
        <View style={st.anneauCentre}>
          <Text style={{ fontWeight: '800', fontSize: 13, color: c.texte }}>{centre ?? court(total)}</Text>
        </View>
      </View>
    </View>
  );
}

export function Legende({ parts }: { parts: Array<{ nom: string; valeur: number; couleur: string }> }) {
  const c = useTheme();
  const total = parts.reduce((s, p) => s + p.valeur, 0) || 1;
  return (
    <View style={{ flex: 1, gap: 5 }}>
      {parts.slice(0, 7).map((p) => (
        <View key={p.nom} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: p.couleur }} />
          <Text style={{ flex: 1, fontSize: 12, color: c.texte }} numberOfLines={1}>{p.nom}</Text>
          <Text style={{ fontSize: 11, color: c.texteSecond }}>{Math.round((p.valeur / total) * 100)} %</Text>
        </View>
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  etiq: { fontSize: 9 },
  anneauCentre: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
});
