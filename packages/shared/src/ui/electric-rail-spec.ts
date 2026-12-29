// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 电流滑轨(electric rail)视觉单一源 —— RN 与控制条共用同一套材质色(对齐 Web `.ihui-electric-*`)。
 *
 * 2026-12-23:RN `ElectricSliderRail` 原先在组件里直写 30+ 语义色字面量(R7 判红);
 * 这里把整套电流材质色收成一份可复用清单,组件只按角色取色,不再私自另开色源。
 * Web 侧 `apps/web/app/globals.css` 的 `.ihui-electric-*` 与本清单逐项同值;
 * 改观感只改这一处,并同轮同步 Web CSS。
 */
export const ELECTRIC_RAIL_PALETTE = {
  baseStops: [
    { offset: '0', color: '#061739' },
    { offset: '0.24', color: '#0b2f7a' },
    { offset: '0.48', color: '#1d4ed8' },
    { offset: '0.68', color: '#0ea5e9' },
    { offset: '0.86', color: '#2563eb' },
    { offset: '1', color: '#071b46' },
  ],
  sheenStops: [
    { offset: '0', color: '#ffffff', opacity: 0.16 },
    { offset: '0.38', color: '#ffffff', opacity: 0 },
    { offset: '1', color: '#020617', opacity: 0.24 },
  ],
  sweepStops: [
    { offset: '0', color: '#7dd3fc', opacity: 0 },
    { offset: '0.26', color: '#7dd3fc', opacity: 0.12 },
    { offset: '0.5', color: '#e0f2fe', opacity: 0.86 },
    { offset: '0.74', color: '#38bdf8', opacity: 0.28 },
    { offset: '1', color: '#38bdf8', opacity: 0 },
  ],
  stripe: 'rgba(191,219,254,0.12)',
  arcBase: 'rgba(191,219,254,0.28)',
  arcAGlow: 'rgba(56,189,248,0.32)',
  arcACore: 'rgba(224,242,254,0.95)',
  arcBGlow: 'rgba(125,211,252,0.3)',
  arcBCore: 'rgba(125,211,252,0.85)',
  railShadow: '#2563eb',
  railBorder: 'rgba(147,197,253,0.34)',
  railSurface: '#0b2f7a',
  gloss: 'rgba(255,255,255,0.34)',
  nodeFill: 'rgba(240,249,255,0.9)',
  nodeBorder: 'rgba(8,47,73,0.38)',
  nodeShadow: '#bae6fd',
  knobFill: '#eff6ff',
  knobBorder: 'rgba(255,255,255,0.92)',
  knobShadow: '#0284c7',
  knobShine: 'rgba(255,255,255,0.86)',
} as const
