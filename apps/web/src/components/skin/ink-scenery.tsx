// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * InkScenery — 「水墨山河」主题的装饰层(2026-12-01 立)。
 *
 * 设计口径(为什么是"上下两条 + 一枚水印",而不是整屏插画):
 *   1. 皮肤只换色板(六键深/浅),中国味道靠纹样表达;纹样跨页面复用一次即可,
 *      逐页贴图会让 200+ 页面各长一张,维护不了也藏不住视觉漂移;
 *   2. 纹样必须**矢量 + 零外部资源**:不引图库、不占带宽、离线(桌面/离线壳)可用;
 *   3. 必须**不可能挡住内容**:只在视口上下两极落笔 ——
 *       上缘 远山三叠(纯渐变淡墨,压在页头下也不脏)
 *       下缘 一条 34px 的灰瓦白墙檐口(瓦当弧 + 白墙 + 龙纹瓦当圆牌)
 *       左下 山河版图水印(≤10% 不透明度)
 *      正文区(中间)天然没有纹样,卡片再密也压不出杂纹。
 *   4. 读屏略过(aria-hidden)、点击穿透(pointer-events:none)、负 z-index 垫在内容之下。
 *
 * 为什么不再画"墙上的花窗/月洞门":那是建筑立面的画法,放进 34px 的檐口里会糊成一团;
 * 檐口只保留"瓦当弧 + 白墙 + 一枚龙纹瓦当"三个符号,小尺寸下反而认得出。
 *
 * 版图口径:装饰性意象图,不是标准地图 —— 轮廓由公开国界数据简化到 1.35° 容差,
 * 只作纹样;凡需要"标准地图"的场景(印刷/正式物料)必须另用带审图号的底图。
 */

import * as React from 'react'

import { INK_MAP_PATH } from '@ihui/design-tokens'

type InkSceneryProps = {
   /** 只在「水墨山河」皮肤生效时挂载;其它皮肤一律不渲染(零成本) */
   active: boolean
}

export function InkScenery({ active }: InkSceneryProps) {
  if (!active) return null
  return (
    <div className="ink-scenery" aria-hidden="true" data-testid="ink-scenery">
      {/* ---------- 上缘:远山三叠 + 雾带(纯淡墨渐变,不含硬线) ---------- */}
      <div className="ink-scenery__plate ink-scenery__sky">
        <svg viewBox="0 0 1440 200" preserveAspectRatio="xMidYMin slice" role="presentation">
          <defs>
            <linearGradient id="ink-far" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ink-mist)" stopOpacity="0.30" />
              <stop offset="100%" stopColor="var(--ink-mist)" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="ink-mid" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ink-jade)" stopOpacity="0.26" />
              <stop offset="100%" stopColor="var(--ink-jade)" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="ink-near" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ink-ink)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--ink-ink)" stopOpacity="0" />
            </linearGradient>
          </defs>

          <path
            d="M0,0 H1440 V150 C1352,168 1298,120 1196,132 C1096,144 1044,186 940,170 C836,154 786,112 682,124 C580,136 528,176 424,162 C318,148 268,110 166,120 C96,127 44,108 0,96 Z"
            fill="url(#ink-far)"
          />
          <path
            d="M0,0 H1440 V96 C1358,120 1306,78 1210,94 C1114,110 1062,146 958,128 C854,110 804,70 700,84 C596,98 542,132 438,116 C336,100 286,66 182,80 C104,90 46,66 0,58 Z"
            fill="url(#ink-mid)"
          />
          <path
            d="M0,0 H1440 V52 C1360,72 1312,38 1216,50 C1120,62 1074,86 972,74 C868,62 822,30 716,44 C612,58 558,80 456,68 C352,56 302,28 200,40 C118,50 56,30 0,24 Z"
            fill="url(#ink-near)"
          />
          <g fill="var(--ink-mist)">
            <ellipse cx="430" cy="168" rx="430" ry="26" opacity="0.09" />
            <ellipse cx="1040" cy="150" rx="330" ry="20" opacity="0.07" />
          </g>
        </svg>
      </div>

      {/* ---------- 左下:山河版图水印 ---------- */}
      <div className="ink-scenery__plate ink-scenery__map">
        <svg viewBox="0 0 1000 708" preserveAspectRatio="xMinYMax meet" role="presentation">
          <path d={INK_MAP_PATH} fill="var(--ink-ink)" fillOpacity="0.055" />
          <path
            d={INK_MAP_PATH}
            fill="none"
            stroke="var(--ink-ink)"
            strokeOpacity="0.10"
            strokeWidth="3"
          />
          <rect
            x="1030"
            y="430"
            width="120"
            height="190"
            rx="12"
            fill="none"
            stroke="var(--ink-tile)"
            strokeOpacity="0.18"
            strokeWidth="3"
            strokeDasharray="12 12"
          />
        </svg>
      </div>

      {/* ---------- 下缘:灰瓦白墙檐口 + 龙纹瓦当 ---------- */}
      <div className="ink-scenery__plate ink-scenery__eave">
        <svg viewBox="0 0 1440 34" preserveAspectRatio="none" role="presentation">
          <defs>
            <pattern id="ink-eave-tile" width="22" height="34" patternUnits="userSpaceOnUse">
              <path
                d="M0,34 V16 a11,11 0 0 1 22,0 V34 Z"
                fill="var(--ink-wall)"
                fillOpacity="0.94"
              />
              <path
                d="M0,16 a11,11 0 0 1 22,0"
                fill="none"
                stroke="var(--ink-tile)"
                strokeOpacity="0.52"
                strokeWidth="1.4"
              />
              <path d="M0,19 H22" stroke="var(--ink-tile)" strokeOpacity="0.24" strokeWidth="1" />
            </pattern>
          </defs>
          <rect x="0" y="0" width="1440" height="34" fill="url(#ink-eave-tile)" />
          <path d="M0,16 H1440" stroke="var(--ink-tile)" strokeOpacity="0.34" strokeWidth="1.6" />

          {/* 龙纹瓦当:檐口右端的圆牌,盘龙 + 云纹 */}
          <g transform="translate(1392 17)">
            <circle r="16.5" fill="var(--ink-paper)" fillOpacity="0.96" />
            <circle r="16.5" fill="none" stroke="var(--ink-tile)" strokeOpacity="0.5" strokeWidth="1.2" />
            <g stroke="var(--ink-ink)" fill="none" strokeLinecap="round" strokeOpacity="0.55">
              <path d="M-7,7 C-13,3 -13,-4 -6,-8 C0,-11 8,-8 10,-2 C11,3 8,7 4,8" strokeWidth="1.7" />
              <path d="M-7,-6 C-9,-8 -10,-6 -11,-4 L-9,-3.6 L-10,-2.4 C-8,-2.6 -7,-4 -7,-6 Z" strokeWidth="1.2" />
              <path d="M9,-3 L13,-5" strokeWidth="1.1" />
              <path d="M4,8 L7,11" strokeWidth="1.1" />
            </g>
            <circle cx="-9.5" cy="-4.6" r="0.7" fill="var(--ink-ink)" fillOpacity="0.6" />
          </g>
        </svg>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
