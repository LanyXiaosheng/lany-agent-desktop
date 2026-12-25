import React from 'react'

export type BotCharacterKind =
  | 'orbit'
  | 'layers'
  | 'compass'
  | 'star'
  | 'shield'
  | 'pulse'
  | 'prism'
  | 'rings'

type PixelTheme = {
  body: string
  light: string
  shade: string
  cheek: string
  extra: string
}

const PIXEL_THEMES: Record<BotCharacterKind, PixelTheme> = {
  // 1. 天线星云蓝：摇头晃脑 + 发光小天线
  orbit: {
    body: '#3b82f6',
    light: '#93c5fd',
    shade: '#1d4ed8',
    cheek: '#f472b6',
    extra: '#38bdf8'
  },
  // 2. 听歌橘精灵：戴复古大耳机 + 摇头听音乐 + 飘像素音符 ♪
  compass: {
    body: '#f97316',
    light: '#fdba74',
    shade: '#c2410c',
    cheek: '#fb7185',
    extra: '#38bdf8'
  },
  // 3. 贴边紫小猫：左右靠贴边偷看 + 竖耳眨眼
  pulse: {
    body: '#8b5cf6',
    light: '#c4b5fd',
    shade: '#6d28d9',
    cheek: '#f9a8d4',
    extra: '#fde047'
  },
  // 4. 薄荷小芽团：双叶嫩芽轻摇 + 软弹跳
  layers: {
    body: '#10b981',
    light: '#6ee7b7',
    shade: '#047857',
    cheek: '#fda4af',
    extra: '#34d399'
  },
  // 5. 暖金星灵：头顶小皇冠 + 轻晃打盹冒 z
  star: { body: '#f59e0b', light: '#fde68a', shade: '#b45309', cheek: '#fb7185', extra: '#60a5fa' },
  // 6. 冰晶小鲸：清透钴蓝 + 头顶像素小水花
  prism: {
    body: '#0ea5e9',
    light: '#7dd3fc',
    shade: '#0369a1',
    cheek: '#f9a8d4',
    extra: '#bae6fd'
  },
  // 7. 墨镜极客熊：酷感反光像素墨镜 + 律动点头
  shield: {
    body: '#64748b',
    light: '#cbd5e1',
    shade: '#334155',
    cheek: '#f472b6',
    extra: '#38bdf8'
  },
  // 8. 樱花云兔：长兔耳轻摆 + 软萌弹跳
  rings: { body: '#f43f5e', light: '#fda4af', shade: '#be123c', cheek: '#fecdd3', extra: '#fef08a' }
}

/**
 * Antigravity-inspired 20×20 Living Pixel Companion Suite (Lany Agent v8).
 * Rich pixel-art shading, crisp edges at 22px–112px, and distinct living behaviors:
 * - compass: headphones + rhythmic head-sway + floating pixel music note ♪
 * - pulse: peeking & leaning playfully toward left/right edge
 * - orbit: glowing star antenna + gentle head bob & blink
 * - star: tiny crown + cozy floating pixel "z" note
 * - layers / prism / shield / rings: sprout bounce, splash, cool shades nod, bunny ear sway
 */
export function PorcelainBotGlyph({
  kind,
  accent,
  phaseDelaySec = 0
}: {
  kind: BotCharacterKind
  accent: string
  uid: string
  phaseDelaySec?: number
}): React.JSX.Element {
  const pal = PIXEL_THEMES[kind]
  const phaseStyle = { '--lany-bot-phase': `${-phaseDelaySec}s` } as React.CSSProperties

  const bodyMotionClass =
    kind === 'compass'
      ? 'lany-px-groove'
      : kind === 'pulse'
        ? 'lany-px-edge-peek'
        : kind === 'orbit' || kind === 'prism'
          ? 'lany-px-head-sway'
          : kind === 'shield'
            ? 'lany-px-nod'
            : 'lany-px-hop'

  return (
    <svg
      viewBox="0 0 20 20"
      className="lany-px-svg size-full overflow-visible"
      data-lany-px-kind={kind}
      style={phaseStyle}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Ground pixel shadow */}
      <rect
        className="lany-px-shadow"
        x="5"
        y="17"
        width="10"
        height="1"
        fill="#0f172a"
        opacity="0.12"
      />

      {/* Floating ambient pixel FX (music note ♪ / sleepy z / star spark / water drop) */}
      {kind === 'compass' ? (
        <g className="lany-px-note" fill={accent || pal.extra}>
          <rect x="15" y="2" width="1" height="4" />
          <rect x="16" y="2" width="2" height="1" />
          <rect x="14" y="5" width="2" height="1" />
        </g>
      ) : null}

      {kind === 'star' ? (
        <g className="lany-px-zzz" fill={pal.extra}>
          <rect x="14" y="2" width="3" height="1" />
          <rect x="15" y="3" width="1" height="1" />
          <rect x="14" y="4" width="3" height="1" />
        </g>
      ) : null}

      {kind === 'prism' ? (
        <g className="lany-px-note" fill={pal.extra}>
          <rect x="9" y="2" width="2" height="1" />
          <rect x="7" y="3" width="1" height="1" />
          <rect x="12" y="3" width="1" height="1" />
        </g>
      ) : null}

      {/* Main animated character body */}
      <g className={bodyMotionClass}>
        {/* ── Top accessories / ears ── */}
        {kind === 'orbit' ? (
          <g>
            <rect x="9" y="4" width="2" height="2" fill="#94a3b8" />
            <g className="lany-px-spark">
              <rect x="9" y="2" width="2" height="2" fill={pal.extra} />
              <rect x="8" y="3" width="4" height="1" fill="#ffffff" opacity="0.7" />
            </g>
          </g>
        ) : null}

        {kind === 'compass' ? (
          /* Pixel over-ear headphones band + ear cups */
          <g>
            <rect x="5" y="4" width="10" height="1" fill="#334155" />
            <rect x="4" y="5" width="1" height="3" fill="#334155" />
            <rect x="15" y="5" width="1" height="3" fill="#334155" />
            <rect x="2" y="8" width="2" height="4" fill="#1e293b" />
            <rect x="16" y="8" width="2" height="4" fill="#1e293b" />
            <rect x="2" y="9" width="1" height="2" fill={pal.extra} />
            <rect x="17" y="9" width="1" height="2" fill={pal.extra} />
          </g>
        ) : null}

        {kind === 'pulse' ? (
          /* Pointed cat ears with pink inner triangles */
          <g>
            <rect x="4" y="4" width="2" height="3" fill={pal.body} />
            <rect x="5" y="5" width="1" height="2" fill={pal.cheek} />
            <rect x="14" y="4" width="2" height="3" fill={pal.body} />
            <rect x="14" y="5" width="1" height="2" fill={pal.cheek} />
          </g>
        ) : null}

        {kind === 'layers' ? (
          /* Twin pixel sprout leaves */
          <g className="lany-px-spark">
            <rect x="9" y="4" width="2" height="3" fill="#059669" />
            <rect x="6" y="3" width="3" height="2" fill="#34d399" />
            <rect x="11" y="3" width="3" height="2" fill="#6ee7b7" />
          </g>
        ) : null}

        {kind === 'star' ? (
          /* Mini golden pixel crown */
          <g fill="#facc15">
            <rect x="7" y="4" width="1" height="2" />
            <rect x="9" y="3" width="2" height="3" />
            <rect x="12" y="4" width="1" height="2" />
            <rect x="7" y="5" width="6" height="1" />
          </g>
        ) : null}

        {kind === 'shield' ? (
          /* Round bear ears */
          <g>
            <rect x="4" y="4" width="3" height="3" fill={pal.body} />
            <rect x="5" y="5" width="1" height="1" fill={pal.light} />
            <rect x="13" y="4" width="3" height="3" fill={pal.body} />
            <rect x="14" y="5" width="1" height="1" fill={pal.light} />
          </g>
        ) : null}

        {kind === 'rings' ? (
          /* Tall bunny ears */
          <g>
            <rect x="5" y="2" width="2" height="5" fill={pal.body} />
            <rect x="6" y="3" width="1" height="3" fill="#ffffff" opacity="0.6" />
            <rect x="13" y="2" width="2" height="5" fill={pal.body} />
            <rect x="13" y="3" width="1" height="3" fill="#ffffff" opacity="0.6" />
          </g>
        ) : null}

        {/* ── Rounded 3-tone shaded pixel chassis ── */}
        <rect x="5" y="6" width="10" height="1" fill={pal.light} />
        <rect x="4" y="7" width="12" height="7" fill={pal.body} />
        <rect x="3" y="8" width="14" height="5" fill={pal.body} />
        {/* Top specular highlight */}
        <rect x="5" y="7" width="4" height="1" fill={pal.light} />
        {/* Bottom depth shade */}
        <rect x="4" y="13" width="12" height="1" fill={pal.shade} />
        <rect x="5" y="14" width="10" height="1" fill={pal.shade} />

        {/* Little pixel feet */}
        <rect className="lany-px-foot-l" x="5" y="15" width="3" height="1" fill={pal.shade} />
        <rect className="lany-px-foot-r" x="12" y="15" width="3" height="1" fill={pal.shade} />

        {/* ── Expressive Face / Eyes / Visor ── */}
        {kind === 'orbit' ? (
          /* Sleek dark visor with glowing pixel eyes */
          <g>
            <rect x="5" y="8" width="10" height="4" fill="#0f172a" />
            <g className="lany-px-eyes">
              <rect x="6" y="9" width="2" height="2" fill="#7dd3fc" />
              <rect x="12" y="9" width="2" height="2" fill="#7dd3fc" />
              <rect x="6" y="9" width="1" height="1" fill="#ffffff" />
              <rect x="12" y="9" width="1" height="1" fill="#ffffff" />
            </g>
          </g>
        ) : kind === 'shield' ? (
          /* Cool reflective pixel sunglasses */
          <g>
            <rect x="4" y="9" width="5" height="3" fill="#0f172a" />
            <rect x="11" y="9" width="5" height="3" fill="#0f172a" />
            <rect x="9" y="9" width="2" height="1" fill="#0f172a" />
            <g className="lany-px-spark">
              <rect x="5" y="9" width="2" height="1" fill="#38bdf8" />
              <rect x="12" y="9" width="2" height="1" fill="#38bdf8" />
            </g>
            <rect x="9" y="12" width="2" height="1" fill="#0f172a" opacity="0.65" />
          </g>
        ) : (
          /* Kawaii pixel eyes + rosy cheeks + tiny smile */
          <g>
            {/* Rosy pixel cheeks */}
            <rect x="4" y="11" width="2" height="1" fill={pal.cheek} opacity="0.85" />
            <rect x="14" y="11" width="2" height="1" fill={pal.cheek} opacity="0.85" />
            {/* Blinking dark eyes with white glint */}
            <g className="lany-px-eyes">
              <rect x="6" y="9" width="2" height="2" fill="#0f172a" />
              <rect x="12" y="9" width="2" height="2" fill="#0f172a" />
              <rect x="6" y="9" width="1" height="1" fill="#ffffff" />
              <rect x="12" y="9" width="1" height="1" fill="#ffffff" />
            </g>
            {/* Closed happy eye line shown briefly or tiny smile */}
            <rect x="9" y="11" width="2" height="1" fill="#0f172a" opacity="0.7" />
          </g>
        )}
      </g>
    </svg>
  )
}
