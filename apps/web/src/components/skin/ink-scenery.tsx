// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * InkScenery — 「水墨山河」主题的装饰层(2026-12-01 立,同日三改:改用水墨长卷底纹)。
 *
 * 为什么从"纯矢量画山"改成"导入的水墨意象 + 矢量版图":
 *   手写的 SVG 山脊在真实工作台里只剩顶部一条可见区(卡片把中部全盖住),
 *   再叠高斯模糊就被压成一团灰雾,既不像画也没有边界。水墨需要笔意与纸感,
 *   这两样靠代码堆路径得不到;改用一次性导入的水墨长卷(宣纸底、远山、云雾、水面),
 *   与界面底色天然同温,读起来就是"纸上有画",而不是"脏了一块"。
 *
 * 三层结构(自下而上):
 *   1. 长卷底纹 ink-scroll.jpg —— 满幅 cover,正片叠底 26%,下缘渐隐;
 *      亮档=宣纸吃墨,暗档=月下淡墨(screen 16%)。
 *   2. 下缘瓦墙 ink-wall.jpg —— 贴视口底 200px,苏州白墙灰瓦 + 龙纹瓦当 + 松枝,
 *      上缘渐隐融进纸里;这一层专管"苏州园林"与"中国龙"。
 *   3. 左下版图 —— 矢量线稿(INK_MAP_PATH),中国地图意象,极淡。
 *
 * 约束不变:读屏略过(aria-hidden)、点击穿透(pointer-events:none)、负 z-index 垫在内容之下;
 * 资产随包(不请求外链),离线壳同样可用;打印一律隐藏。
 *
 * 版图口径:装饰性意象图,不是标准地图 —— 轮廓由公开国界数据简化到 1.35° 容差,
 * 只作纹样;凡需要"标准地图"的场景(印刷/正式物料)必须另用带审图号的底图。
 * 长卷与瓦墙为 AI 生成的水墨意象(非文物图像、非实景照片),仅作界面底纹。
 */

import * as React from 'react'

import { INK_MAP_PATH } from '@ihui/design-tokens'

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
    <div className="ink-scenery" aria-hidden="true" data-testid="ink-scenery">
      {/* 长卷底纹:宣纸上的水墨山水(位图,随包离线) */}
      <div className="ink-scenery__plate ink-scenery__scroll" style={{ backgroundImage: SCROLL_IMAGE }} />

      {/* 下缘瓦墙:苏州白墙灰瓦 + 龙纹瓦当 + 松枝 */}
      <div className="ink-scenery__plate ink-scenery__wall" style={{ backgroundImage: WALL_IMAGE }} />

      {/* 左下:山河版图线稿(矢量,极淡) */}
      <div className="ink-scenery__plate ink-scenery__map">
        <svg viewBox="0 0 1000 708" preserveAspectRatio="xMinYMax meet" role="presentation">
          <path d={INK_MAP_PATH} fill="var(--ink-ink)" fillOpacity="0.035" />
          <path
            d={INK_MAP_PATH}
            fill="none"
            stroke="var(--ink-ink)"
            strokeOpacity="0.11"
            strokeWidth="6"
          />
          <rect
            x="1030"
            y="430"
            width="120"
            height="190"
            rx="12"
            fill="none"
            stroke="var(--ink-tile)"
            strokeOpacity="0.14"
            strokeWidth="6"
            strokeDasharray="14 14"
          />
        </svg>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
