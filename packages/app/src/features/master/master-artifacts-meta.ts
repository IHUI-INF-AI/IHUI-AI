// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 产物屏的种类文案与时间格式（2026-12-10 O76 第二十五刀），从屏内原样抽出。
 */

/** 后端 kind → 屏内文案键；未知 kind 原样显示，不冒充成"文件"。 */
const KIND_KEYS: Record<string, string> = {
  file: 'kindFile',
  document: 'kindDocument',
  doc: 'kindDocument',
  report: 'kindReport',
  image: 'kindImage',
  photo: 'kindImage',
  table: 'kindTable',
  sheet: 'kindTable',
  slide: 'kindSlides',
  slides: 'kindSlides',
  deck: 'kindSlides',
}

function kindLabel(
  kind: string,
  t: (key: string, values?: Record<string, unknown>) => string,
): string {
  const key = KIND_KEYS[kind]
  return key ? t(`masterArtifacts.${key}`) : kind
}

/**
 * 产物更新时间：绝对时刻而非"几分钟前"。
 * 产物是交付件，用户拿它跟别人核对时"更新于 12-09 14:20"比"2 小时前"更可引用。
 */
function formatArtifactTime(iso: string): string {
  if (!iso) return ''
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return ''
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(at)
  } catch {
    return at.toISOString().slice(5, 16).replace('T', ' ')
  }
}

export { KIND_KEYS, formatArtifactTime, kindLabel }
