// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { MyCreationItem } from '@ihui/api-client'
import type { MaterialItem } from '../components/MaterialList'

/**
 * 我的创作(ChatScreen 素材库 / HomeScreen 内容区)三件套。
 *
 * 两屏原本各抄一份:strField 与 formatDetailValue 逐字相同,mapMyCreationItem
 * 逻辑等价但各写各的注释与局部变量名。收在此处后,字段映射只改一处。
 */

/** 安全读取 MyCreationItem 索引字段([key:string]: unknown 索引签名,强类型化避免 any) */
export function strField(it: MyCreationItem, key: string): string {
  const v: unknown = it[key]
  return typeof v === 'string' ? v : ''
}

/**
 * MyCreationItem → MaterialItem(对齐 Uniapp loadMaterialContent 各 tab 字段映射:
 * agent=文本(text 预览)/plugin=图片(agentUrl 缩略图)/workflow=视频(poster/cover 缩略图))。
 *
 * agents 表主键是 agentId(非 id),删除接口 DELETE /agents/:agentId 也需要 agentId,
 * 故 agent 条目优先取 agentId,workflow/plugin 才回退到 id;
 * 空标题回退词由调用方以 t 透传,禁止端内写死。
 */
export function mapMyCreationItem(
  it: MyCreationItem,
  category: string,
  t: (key: string) => string,
): MaterialItem {
  const itemId = strField(it, 'agentId') || it.id
  if (category === 'image') {
    return {
      id: itemId,
      title: it.name || t('home.contentImage'),
      type: 'image' as const,
      url: strField(it, 'agentUrl') || strField(it, 'url') || undefined,
      createdAt: it.createdAt,
    }
  }
  if (category === 'video') {
    return {
      id: itemId,
      title: it.name || t('home.contentVideo'),
      type: 'video' as const,
      url:
        strField(it, 'posterUrl') ||
        strField(it, 'coverUrl') ||
        strField(it, 'thumbnail') ||
        strField(it, 'agentUrl') ||
        strField(it, 'url') ||
        undefined,
      createdAt: it.createdAt,
    }
  }
  return {
    id: itemId,
    title: it.name || t('home.contentText'),
    type: 'text' as const,
    text: it.description ?? '',
    createdAt: it.createdAt,
  }
}

/**
 * 素材详情字段值 → 展示文本:boolean/对象转字符串,null/undefined/空串返回 ''
 * 隐藏该行;布尔文案由调用方以 i18n 传入。
 */
export function formatDetailValue(v: unknown, yesLabel: string, noLabel: string): string {
  if (v === null || v === undefined || v === '') return ''
  if (typeof v === 'boolean') return v ? yesLabel : noLabel
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
