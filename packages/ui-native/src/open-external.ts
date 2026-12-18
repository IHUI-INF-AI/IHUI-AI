// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 打开外部链接(app 内跳到系统浏览器 / 拨号 / 邮件)的唯一出口。
 *
 * 为什么需要它:`Linking.openURL` 在三根面被直接调了 17 处,形态三种 ——
 *   ① 12 处裸调,没有 catch:设备上打不开(没装对应应用 / 无浏览器)时 Promise 被拒,
 *      用户点了**没有任何反应**,屏上也不报错;
 *   ② 5 处各写各的 catch,文案散在 chatRoom / toolsPage / pdfToolsPage / teamDetail / dataRights
 *      五个命名空间里,同一件事五种说法;
 *   ③ 1 处(ConnectedAccountsScreen)写成 canOpenURL 探测 + catch 的完整形态 ——
 *      这其实是事实标准,只是没被提出来。
 *
 * 关键设计:**不做 canOpenURL 前置探测**。
 *   iOS 的 `canOpenURL` 对 `tel:` / `mailto:` / 自定义 scheme 需要 Info.plist 的
 *   `LSApplicationQueriesSchemes` 登记,本仓 app.json 只登记了 weixin / wechat / weixinULAPI
 *   ⇒ 对 tel: 与 mailto: 它**恒返回 false**。若按"探测不通过就当打不开"处理,
 *   会把手机上明明能拨号的 tel: 判成打不开(比不判更糟,且是静默功能倒退)。
 *   可靠判据只有一条:`openURL` 自己被拒。http(s) 走 canOpenURL 也只能提前发现
 *   "设备没有浏览器"这种极罕见情形,收益抵不过这条坑。
 *
 * 失败提示不写在本函数里 —— 文案属业务语境(下载失败 / 拨号失败 / 通用打不开),
 * 由调用方通过 `onFail` 决定,文案的单一真相源是 i18n key。
 *
 * 共享屏(packages/app)没有自己的提示栈,也不该知道端用的是什么弹窗 ⇒ 它们只调
 * `openExternal(url)`,由端在 `setOpenExternalFailureHandler` 注册一处默认兜底。
 * 端没注册时保持静默(= 改造前行为,不倒退)。
 */

import { Linking } from './rn'

/** 失败时的默认兜底(由端注册一次)。参数是原始 url,便于埋点或差异化文案。 */
export type OpenExternalFailureHandler = (url: string) => void

let failureHandler: OpenExternalFailureHandler | null = null

/**
 * 注册 / 注销默认失败兜底。端在提示栈就绪后注册一次,卸载时传 null 摘掉。
 * 共享屏的 `openExternal(url)` 失败就会走到这里 —— 一次注册,三端共享屏全覆盖。
 */
export function setOpenExternalFailureHandler(handler: OpenExternalFailureHandler | null): void {
  failureHandler = handler
}

/**
 * 打开外部链接。
 *
 * @param url    目标地址(`https://…` / `tel:…` / `mailto:…`)。空串或全空白直接判失败,不抛。
 * @param onFail 打不开时的回调(在 try/catch 内的同步调用,不接管 Promise)。不传则走注册的默认兜底。
 * @returns      真的交给了系统 = true;地址为空或系统拒绝 = false。**本函数从不抛**。
 */
export async function openExternal(url: string, onFail?: () => void): Promise<boolean> {
  const target = (url ?? '').trim()
  const fail = () => {
    if (onFail) onFail()
    else failureHandler?.(target)
  }
  if (!target) {
    fail()
    return false
  }
  try {
    await Linking.openURL(target)
    return true
  } catch {
    fail()
    return false
  }
}

/**
 * 跳本应用的系统设置页(用户拒绝权限后"去设置"的唯一出口)。
 *
 * 为什么需要它:`Linking.openSettings` 在三根面被直接调了 9 处,形态只有一种 ——
 * 裸 `await` 或 `void` 丢弃。Android 上部分 ROM 没有能响应设置 Intent 的 Activity 时
 * 它会 reject,用户点了"去设置"**什么都没发生**、屏上也不报错;而"去设置"恰恰是
 * 权限被拒之后唯一的自救路径,静默失败等于把用户卡死在门外。
 *
 * 与 `openExternal` 的差别:目标不是 url,没有 `canOpenURL` 那层白名单坑,也不需要
 * 区分具体链接;失败文案固定为"打不开设置",所以用独立的兜底 handler,
 * 不与链接失败混用(混用会让链接兜底 handler 收到一个伪造的 url)。
 */
export type OpenAppSettingsFailureHandler = () => void

let appSettingsFailureHandler: OpenAppSettingsFailureHandler | null = null

/** 注册 / 注销默认失败兜底。端在提示栈就绪后注册一次,卸载时传 null 摘掉。 */
export function setOpenAppSettingsFailureHandler(
  handler: OpenAppSettingsFailureHandler | null,
): void {
  appSettingsFailureHandler = handler
}

/**
 * 打开本应用的系统设置页。
 *
 * @param onFail 打不开时的回调(同步调用)。不传则走注册的默认兜底;都没注册时静默(= 改造前行为,不倒退)。
 * @returns      真的交给了系统 = true;系统拒绝 = false。**本函数从不抛**。
 */
export async function openAppSettings(onFail?: () => void): Promise<boolean> {
  const fail = () => {
    if (onFail) onFail()
    else appSettingsFailureHandler?.()
  }
  try {
    await Linking.openSettings()
    return true
  } catch {
    fail()
    return false
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
