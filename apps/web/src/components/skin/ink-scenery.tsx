// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * InkScenery — 「水墨山河」主题的装饰层(2026-12-01 立,同日五改:按真实工作台校准)。
 *
 * 关键认知(在真实工作台里实测后修正):
 *   面板、卡片、侧栏全部是不透明底色 —— 垫在 z-index:-1 的底纹根本看不见,
 *   能看见的只有面板之间的缝。所以拆成两层:
 *     · 纸纹层(前, z-index:30):水墨长卷低倍正片叠底,把整屏"印"在宣纸上;
 *     · 画心层(后, z-index:-1):瓦墙与版图,只从面板缝隙里露一条边,不压正文。
 *
 * 内容:
 *   1. 长卷 ink-scroll.jpg —— 满幅 cover,11% multiply,上重下淡(顶部见山、底部留白);
 *      暗档改 screen 7%,是"月下淡墨"而不是"黑底白雾"。
 *   2. 下缘瓦墙 ink-wall.jpg —— 贴底 110px,苏州白墙灰瓦 + 龙纹瓦当 + 松枝,垫在面板之后。
 *   3. 左下版图 —— 矢量线稿(INK_MAP_PATH),中国地图意象,极淡,躲开输入框。
 *
 * 约束:读屏略过(aria-hidden)、点击穿透(pointer-events:none)、打印隐藏;
 * 资产随包(不请求外链),离线壳同样可用。
 * 版图口径:装饰性意象图,不是标准地图 —— 轮廓由公开国界数据简化到 1.35° 容差,
 * 只作纹样;凡需要"标准地图"的场景(印刷/正式物料)必须另用带审图号的底图。
 * 长卷与瓦墙为 AI 生成的水墨意象(非文物图像、非实景照片),仅作界面底纹。
 */

import * as React from 'react'

import { INK_MAP_PATH, rnRadius } from '@ihui/design-tokens'

import { withBasePath } from '@/config/base-path'

type InkSceneryProps = {
  /** 只在「水墨山河」皮肤生效时挂载;其它皮肤一律不渲染(零成本) */
  active: boolean
}

/** 两张底纹走 withBasePath:GitHub Pages 部署在 /<repo>/ 下,站内绝对路径必须带前缀 */
const SCROLL_IMAGE = `url(${withBasePath('/skins/ink-scroll.jpg')})`
const WALL_IMAGE = `url(${withBasePath('/skins/ink-wall.jpg')})`

export function InkScenery({ active }: InkSceneryProps) {
  if (!active) return null
  return (
    <>
      {/* 纸纹层:压在内容之上,低倍正片叠底 —— 整屏像印在宣纸上 */}
      <div className="ink-scenery ink-scenery--front" aria-hidden="true" data-testid="ink-scenery">
        <div className="ink-scenery__plate ink-scenery__scroll" style={{ backgroundImage: SCROLL_IMAGE }} />

        {/* 左下:山河版图线稿(矢量,极淡,躲开输入框) */}
        <div className="ink-scenery__plate ink-scenery__map">
          <svg viewBox="0 0 1000 708" preserveAspectRatio="xMinYMax meet" role="presentation">
            <path d={INK_MAP_PATH} fill="var(--ink-ink)" fillOpacity="0.03" />
            <path
              d={INK_MAP_PATH}
              fill="none"
              stroke="var(--ink-ink)"
              strokeOpacity="0.09"
              strokeWidth="6"
            />
            <rect
              x="1030"
              y="430"
              width="120"
              height="190"
              rx={rnRadius.xl}
              fill="none"
              stroke="var(--ink-tile)"
              strokeOpacity="0.12"
              strokeWidth="6"
              strokeDasharray="14 14"
            />
          </svg>
        </div>
      </div>

      {/* 画心层:垫在内容之后,苏州白墙灰瓦 + 龙纹瓦当只从底缝露出 */}
      <div className="ink-scenery ink-scenery--back" aria-hidden="true" data-testid="ink-scenery-back">
        <div className="ink-scenery__plate ink-scenery__wall" style={{ backgroundImage: WALL_IMAGE }} />
      </div>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
