// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 调起系统分享面板的唯一出口。
 *
 * 为什么需要它:`Share.share` 在三根面被直接调了 24 处,结果处理三种写法 ——
 *   ① 3 处判 `result.action === Share.sharedAction`(正确形态,但只有 3 处这么写);
 *   ② 12 处 `catch { /* ignore *\/ }` / `.catch(() => undefined)`,
 *      把"真失败"和"用户取消"一起吞掉 —— 用户点了分享、面板没起来,屏上什么都不说;
 *   ③ 9 处完全不接 Promise(浮空 rejection)。
 *
 * 一个必须写进代码的事实:**Android 的系统分享忽略 `url`,只认 `message`。**
 *   本仓已经有两处屏在自己的注释里记过这件事(AiSkillDetailScreen / AiCareerScreen),
 *   它们各自为了"iOS 能分享文件、Android 只能给路径"写了 Platform 分支 ——
 *   但同一句话没有沉淀到任何公共出口,于是 ProfileScreen 的"分享图片"至今是
 *   `{ message: imageUrl, url: imageUrl }` 一把梭:iOS 发出去是链接卡片,
 *   安卓发出去是一串裸 URL 文本,两端长相不同。
 *   本出口不改业务语义(要不要把图片下载成本地文件再分享是产品决定),
 *   只把"Android 忽略 url"写进入口,并在返回值里如实区分三种结果。
 *
 * 三种结果:
 *   shared    用户真的选了某个目标并发出
 *   dismissed 用户取消 / 返回(RN 用 resolve 表示,**不是错误**)
 *   failed    面板没起来(无可用目标 / 平台拒绝)—— 这才是需要提示的那一种
 */

import { Share } from './rn'

export type ShareOutcome = 'shared' | 'dismissed' | 'failed'

export type ShareContent = {
  /** 标题(Android 用作 chooser 标题,iOS 部分目标会显示) */
  title?: string
  /** 正文。**Android 只认这个字段**;要给安卓一条能点的东西,就把链接写进来 */
  message?: string
  /** 附件/链接地址。**仅 iOS 生效**,Android 会静默忽略(本仓已实测) */
  url?: string
}

/**
 * 调起系统分享面板。
 *
 * @param content 至少要有 message 或 url 之一,否则直接判 failed(不弹空面板)
 * @param onFail  面板没起来时的回调(用户取消**不**触发)
 * @returns       shared / dismissed / failed。**本函数从不抛**。
 */
export async function shareContent(
  content: ShareContent,
  onFail?: () => void,
): Promise<ShareOutcome> {
  const title = content.title?.trim() || undefined
  const message = content.message?.trim() || undefined
  const url = content.url?.trim() || undefined
  // RN 的 ShareContent 是联合类型(有 url 与只有 message 两支),逐支构造而不是硬塞
  let payload: Parameters<typeof Share.share>[0]
  if (url) payload = { title, message, url }
  else if (message) payload = { title, message }
  else {
    onFail?.()
    return 'failed'
  }
  try {
    const result = await Share.share(payload)
    return result.action === Share.sharedAction ? 'shared' : 'dismissed'
  } catch {
    onFail?.()
    return 'failed'
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
