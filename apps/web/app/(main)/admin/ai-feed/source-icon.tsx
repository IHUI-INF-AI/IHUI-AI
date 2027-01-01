// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useState } from 'react'

/**
 * AI 资讯数据源图标。
 * 图标均为各品牌/站点官方真实素材（站内静态资源），不手绘、不依赖外链：
 * - 模型厂商与 AI 公司：复用 /brands 与 /images 既有品牌矢量；
 * - 国内内容平台：复用 /publish-icons 既有官方图标；
 * - 科技媒体与社区：官方站点 favicon，落盘在 /ai-feed-icons。
 * 无图标或加载失败时回落到品牌色首字方块，保证每行都有可辨识标识。
 */

const SOURCE_ICON_SRC: Record<string, string> = {
  // 模型厂商 / AI 公司（复用既有品牌资产）
  openai: '/brands/models/openai-lobe.svg',
  anthropic: '/brands/models/anthropic.svg',
  google: '/brands/models/google.svg',
  meta: '/brands/models/meta.svg',
  microsoft: '/brands/models/microsoft.svg',
  mistral: '/brands/models/mistralai.svg',
  nvidia: '/brands/models/nvidia.svg',
  huggingface: '/brands/models/huggingface.svg',
  github: '/images/oauth-providers/github.svg',
  apple: '/images/oauth-providers/apple.svg',
  cohere: '/brands/models/cohere.svg',
  stability: '/brands/models/stability.svg',
  xai: '/brands/models/xai-lobe.svg',
  qwen: '/brands/models/qwen.svg',
  zhipu: '/brands/models/zhipu-lobe.svg',
  deepseek: '/brands/models/deepseek.svg',
  moonshot: '/brands/models/moonshotai.svg',
  tencent: '/brands/models/tencent-lobe.svg',
  modelscope: '/brands/ai-world/apps/modelscope.png',
  siliconflow: '/brands/ai-world/apps/siliconflow.png',
  // 国内内容平台（复用发布平台官方图标）
  weibo: '/publish-icons/weibo.png',
  zhihu: '/publish-icons/zhihu.png',
  '36kr': '/publish-icons/36kr.ico',
  juejin: '/publish-icons/juejin.png',
  bilibili: '/publish-icons/bilibili.ico',
  toutiao: '/publish-icons/toutiao.png',
  sina: '/publish-icons/sina.png',
  // 科技媒体 / 社区（官方站点 favicon，站内落盘）
  techcrunch: '/ai-feed-icons/techcrunch.jpg',
  zhidx: '/ai-feed-icons/zhidx.png',
  qbitai: '/ai-feed-icons/qbitai.png',
  ithome: '/ai-feed-icons/ithome.png',
  leiphone: '/ai-feed-icons/leiphone.png',
  v2ex: '/ai-feed-icons/v2ex.jpg',
  sspai: '/ai-feed-icons/sspai.png',
  hackernews: '/ai-feed-icons/hackernews.png',
  verge: '/ai-feed-icons/verge.png',
  venturebeat: '/ai-feed-icons/venturebeat.png',
  mit: '/ai-feed-icons/mit.png',
  ars: '/ai-feed-icons/ars.png',
  arxiv: '/ai-feed-icons/arxiv.png',
  wired: '/ai-feed-icons/wired.png',
  producthunt: '/ai-feed-icons/producthunt.png',
  jiqizhixin: '/ai-feed-icons/jiqizhixin.png',
  paperweekly: '/ai-feed-icons/paperweekly.png',
}

/** 历史源 icon 字段为空或同品牌不同写法时的归一化映射（key=sourceCode）。 */
const SOURCE_CODE_ICON_ALIAS: Record<string, string> = {
  'openai-blog': 'openai',
  'nvidia-ai': 'nvidia',
  'google-research': 'google',
  'apple-ml': 'apple',
  'theverge-ai': 'verge',
  'huggingface-blog': 'huggingface',
  'wired-ai': 'wired',
  'arxiv-cs-ai': 'arxiv',
  xinzhiqiang: 'zhidx',
  microsoft: 'microsoft',
  meta: 'meta',
}

export function resolveSourceIconSrc(sourceCode: string, icon: string | null): string | null {
  // 历史同品牌别名优先于旧 icon 字段（如 xinzhiqiang 旧源指向智东西 zhidx 图标）
  const key = SOURCE_CODE_ICON_ALIAS[sourceCode] || icon || sourceCode
  return SOURCE_ICON_SRC[key] ?? null
}

interface AiFeedSourceIconProps {
  sourceCode: string
  icon: string | null
  name: string
  color?: string | null
}

export function AiFeedSourceIcon({ sourceCode, icon, name, color }: AiFeedSourceIconProps) {
  const [failed, setFailed] = useState(false)
  const src = resolveSourceIconSrc(sourceCode, icon)

  if (src && !failed) {
    return (
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-1.5">
        {/* 站内静态官方图标，按原始比例 object-contain 展示 */}
        <img
          src={src}
          alt=""
          aria-hidden="true"
          className="h-full w-full object-contain"
          loading="lazy"
          onError={() => setFailed(true)}
        />
      </span>
    )
  }

  const initial = (name.trim().charAt(0) || '?').toUpperCase()
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-body font-semibold text-white ring-1 ring-line-divider"
      style={color ? { backgroundColor: color } : undefined}
    >
      {initial}
    </span>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
