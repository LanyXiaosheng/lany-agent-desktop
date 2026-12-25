// Pixel companion SVG data URLs for every BotMascotId (replaces legacy animal mascot SVGs).
// Used anywhere an <img src={BOT_MASCOT_URLS[id]}> or data-URL avatar is still required (e.g. tips, Slack export).
import type { BotMascotId } from '../../../../shared/bot-avatar'
import type { BotCharacterKind } from './PorcelainBotGlyph'

type PixelTheme = {
  body: string
  light: string
  shade: string
  cheek: string
  extra: string
}

const THEMES: Record<BotCharacterKind, PixelTheme> = {
  orbit: {
    body: '#3b82f6',
    light: '#93c5fd',
    shade: '#1d4ed8',
    cheek: '#f472b6',
    extra: '#38bdf8'
  },
  compass: {
    body: '#f97316',
    light: '#fdba74',
    shade: '#c2410c',
    cheek: '#fb7185',
    extra: '#38bdf8'
  },
  pulse: {
    body: '#8b5cf6',
    light: '#c4b5fd',
    shade: '#6d28d9',
    cheek: '#f9a8d4',
    extra: '#fde047'
  },
  layers: {
    body: '#10b981',
    light: '#6ee7b7',
    shade: '#047857',
    cheek: '#fda4af',
    extra: '#34d399'
  },
  star: { body: '#f59e0b', light: '#fde68a', shade: '#b45309', cheek: '#fb7185', extra: '#60a5fa' },
  prism: {
    body: '#0ea5e9',
    light: '#7dd3fc',
    shade: '#0369a1',
    cheek: '#f9a8d4',
    extra: '#bae6fd'
  },
  shield: {
    body: '#64748b',
    light: '#cbd5e1',
    shade: '#334155',
    cheek: '#f472b6',
    extra: '#38bdf8'
  },
  rings: { body: '#f43f5e', light: '#fda4af', shade: '#be123c', cheek: '#fecdd3', extra: '#fef08a' }
}

const MASCOT_KIND: Record<BotMascotId, BotCharacterKind> = {
  A1: 'orbit',
  B1: 'layers',
  D1: 'compass',
  E1: 'star',
  F1: 'shield',
  G1: 'pulse',
  H1: 'prism',
  H2: 'rings',
  I1: 'orbit',
  J1: 'layers',
  K2: 'compass',
  L2: 'star',
  M1: 'shield',
  N1: 'pulse',
  O1: 'prism',
  P3: 'rings',
  Q1: 'orbit',
  R3: 'layers',
  S2: 'compass',
  T1: 'star'
}

function buildPixelSvgDataUrl(kind: BotCharacterKind): string {
  const p = THEMES[kind]
  const topAccessory =
    kind === 'orbit'
      ? `<rect x="9" y="4" width="2" height="2" fill="#94a3b8"/><rect x="9" y="2" width="2" height="2" fill="${p.extra}"/>`
      : kind === 'compass'
        ? `<rect x="5" y="4" width="10" height="1" fill="#334155"/><rect x="4" y="5" width="1" height="3" fill="#334155"/><rect x="15" y="5" width="1" height="3" fill="#334155"/><rect x="2" y="8" width="2" height="4" fill="#1e293b"/><rect x="16" y="8" width="2" height="4" fill="#1e293b"/><rect x="2" y="9" width="1" height="2" fill="${p.extra}"/><rect x="17" y="9" width="1" height="2" fill="${p.extra}"/>`
        : kind === 'pulse'
          ? `<rect x="4" y="4" width="2" height="3" fill="${p.body}"/><rect x="5" y="5" width="1" height="2" fill="${p.cheek}"/><rect x="14" y="4" width="2" height="3" fill="${p.body}"/><rect x="14" y="5" width="1" height="2" fill="${p.cheek}"/>`
          : kind === 'layers'
            ? `<rect x="9" y="4" width="2" height="3" fill="#059669"/><rect x="6" y="3" width="3" height="2" fill="#34d399"/><rect x="11" y="3" width="3" height="2" fill="#6ee7b7"/>`
            : kind === 'star'
              ? `<rect x="7" y="4" width="1" height="2" fill="#facc15"/><rect x="9" y="3" width="2" height="3" fill="#facc15"/><rect x="12" y="4" width="1" height="2" fill="#facc15"/><rect x="7" y="5" width="6" height="1" fill="#facc15"/>`
              : kind === 'shield'
                ? `<rect x="4" y="4" width="3" height="3" fill="${p.body}"/><rect x="13" y="4" width="3" height="3" fill="${p.body}"/>`
                : kind === 'rings'
                  ? `<rect x="5" y="2" width="2" height="5" fill="${p.body}"/><rect x="13" y="2" width="2" height="5" fill="${p.body}"/>`
                  : `<rect x="9" y="2" width="2" height="1" fill="${p.extra}"/><rect x="7" y="3" width="1" height="1" fill="${p.extra}"/><rect x="12" y="3" width="1" height="1" fill="${p.extra}"/>`

  const face =
    kind === 'orbit'
      ? `<rect x="5" y="8" width="10" height="4" fill="#0f172a"/><rect x="6" y="9" width="2" height="2" fill="#7dd3fc"/><rect x="12" y="9" width="2" height="2" fill="#7dd3fc"/><rect x="6" y="9" width="1" height="1" fill="#ffffff"/><rect x="12" y="9" width="1" height="1" fill="#ffffff"/>`
      : kind === 'shield'
        ? `<rect x="4" y="9" width="5" height="3" fill="#0f172a"/><rect x="11" y="9" width="5" height="3" fill="#0f172a"/><rect x="9" y="9" width="2" height="1" fill="#0f172a"/><rect x="5" y="9" width="2" height="1" fill="#38bdf8"/><rect x="12" y="9" width="2" height="1" fill="#38bdf8"/>`
        : `<rect x="4" y="11" width="2" height="1" fill="${p.cheek}" opacity="0.85"/><rect x="14" y="11" width="2" height="1" fill="${p.cheek}" opacity="0.85"/><rect x="6" y="9" width="2" height="2" fill="#0f172a"/><rect x="12" y="9" width="2" height="2" fill="#0f172a"/><rect x="6" y="9" width="1" height="1" fill="#ffffff"/><rect x="12" y="9" width="1" height="1" fill="#ffffff"/><rect x="9" y="11" width="2" height="1" fill="#0f172a" opacity="0.7"/>`

  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" shape-rendering="crispEdges">',
    '<rect x="5" y="17" width="10" height="1" fill="#0f172a" opacity="0.12"/>',
    topAccessory,
    `<rect x="5" y="6" width="10" height="1" fill="${p.light}"/>`,
    `<rect x="4" y="7" width="12" height="7" fill="${p.body}"/>`,
    `<rect x="3" y="8" width="14" height="5" fill="${p.body}"/>`,
    `<rect x="5" y="7" width="4" height="1" fill="${p.light}"/>`,
    `<rect x="4" y="13" width="12" height="1" fill="${p.shade}"/>`,
    `<rect x="5" y="14" width="10" height="1" fill="${p.shade}"/>`,
    `<rect x="5" y="15" width="3" height="1" fill="${p.shade}"/>`,
    `<rect x="12" y="15" width="3" height="1" fill="${p.shade}"/>`,
    face,
    '</svg>'
  ].join('')

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

const URL_CACHE: Partial<Record<BotCharacterKind, string>> = {}
function urlFor(id: BotMascotId): string {
  const kind = MASCOT_KIND[id]
  return (URL_CACHE[kind] ??= buildPixelSvgDataUrl(kind))
}

export const BOT_MASCOT_URLS: Record<BotMascotId, string> = {
  A1: urlFor('A1'),
  B1: urlFor('B1'),
  D1: urlFor('D1'),
  E1: urlFor('E1'),
  F1: urlFor('F1'),
  G1: urlFor('G1'),
  H1: urlFor('H1'),
  H2: urlFor('H2'),
  I1: urlFor('I1'),
  J1: urlFor('J1'),
  K2: urlFor('K2'),
  L2: urlFor('L2'),
  M1: urlFor('M1'),
  N1: urlFor('N1'),
  O1: urlFor('O1'),
  P3: urlFor('P3'),
  Q1: urlFor('Q1'),
  R3: urlFor('R3'),
  S2: urlFor('S2'),
  T1: urlFor('T1')
}
