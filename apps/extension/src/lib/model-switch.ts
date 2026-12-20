// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 台账票 G-53 / 票 68(web、小程序、RN 三腿已装车并有同名端内件,本文件是扩展腿):
// 「流式中切换模型 → 终止后自动带入新模型」在本端的唯一出口。
//
// 判据表与参照件逐条同值(`apps/web/src/hooks/use-chat/model-switch.ts`、
// `apps/miniapp-taro/src/pkg-ai/ai/model-switch.ts`、`apps/mobile-rn/src/lib/model-switch.ts`),
// 四端只许同一套**判据**:
//  ①模型没变(挂载首帧 / fetchModels 回填)⇒ 不终止;
//  ②没有在途流 ⇒ 不终止(纯换档不该打断任何东西,也不该打扰用户);
//  ③变了且有流 ⇒ 终止。
//
// 纯判据已统一到 `@ihui/shared/chat/model-switch`（四端唯一真相源），本文件只保留扩展端的
// 平台终止动作，并原样转出判据以保持端内 import 路径兼容。
//
// ③的**结果**本端按机主定档只取"终止"这一半(与 web/RN 不同,差异是裁定的,不是漏的):
// 换档终止在途轮后,本端不自动用新模型重发这一轮 —— 用户下一条消息自然走新档位。
// 因此本端**不**接 `resolveRoundModel`(仅保留转出供四端判据表对照),也**不**需要 web/RN 那个"最新档" ref 出口。
//
// 平台差异(照 RN 腿同一条口径写清,不照搬 web 的多余出口):web 的终止出口还带「标记 #21 中断态」
// 「通知网关 /api/ai/chat/abort」「回收压缩预告」,这三样扩展端没有对应链路(侧栏既没有 interrupted-message
// 态,api-client 的 streamChat 也只有本地 signal)。而本端的在途旗是 ChatPage 的 `streaming`,它一处驱动
// 三样东西:发送表单的「入队 vs 发送」分叉、QueueBar 的许可门、TaskStatusBar 的转圈 —— 不回收就是停不下来。
// 面向用户的理由复用本页既有 `notice` 状态条(与 onCompaction / onPartialDone 同一出口,不新立 UI);
// 理由文本取本端**已有**键 `chat.partialDoneTitle` —— 三端参照件用的 `chat.modelSwitchStopped` 在本端
// 词包里不存在,补键不在本腿射程内,而取不到键时 t() 会把原始键名直接打到屏幕上(破窗)。
// **终止动作与既有 stop 路径同源**:本端已有的两条停流把手(D38「打断并执行」的 stopFirst、
// 15s 首字超时的 setTimeout abort)用的都是 ChatPage 的同一个 `abortRef` 句柄;本模块接的也是
// 这一个 ref,不再新开第三种停流语义、不新建第二条 abort 通道。

/** 终止一条在途流所需的依赖(全部显式注入,便于断言"到底调了哪几条出口",本模块不 import React/chrome/i18n)。 */
export interface ExtTerminateStreamDeps {
  /** 在途流的控制器;「打断并执行」与「流式中切换模型」共用同一个 ref。 */
  abortRef: { current: AbortController | null }
  /** 回收本端在途旗(= ChatPage 的 `setStreaming(false)`);不回收则队列条与状态条永远亮着。 */
  reclaimStreaming: () => void
  /**
   * 面向用户的终止原因(本端现取「回答被中断,以下内容可能不完整」)。
   * 缺省 = 静默,即用户自己点「停止」的既有行为 —— 那条路径不需要额外解释。
   */
  notice?: string
  /** 呈现 notice 的出口(注入而非在模块里调 setNotice/i18n,保持本模块可纯测)。 */
  showNotice?: (message: string) => void
}

/**
 * 终止当前在途的流式回答,与改造前 ChatPage 的 abort 动作逐动作等值(abort → 回收在途旗),
 * notice 只在本轮**确实终止了一条流**且调用方给了理由时才呈现。
 *
 * 刻意不把 `abortRef` 置 null:控制器由该流自己的 `finally`(ChatPage 的代际守卫
 * `if (abortRef.current === controller) abortRef.current = null`)回收,在这里置空会让那条清理
 * 条件失真,下一轮流又被上一轮的句柄顶掉。
 *
 * @returns 是否真的终止了一条流。`false` = 当前没有控制器(纯换档,不该打扰用户)。
 */
export function terminateActiveStream(deps: ExtTerminateStreamDeps): boolean {
  const controller = deps.abortRef.current
  if (!controller) return false

  controller.abort()
  deps.reclaimStreaming()
  if (deps.notice && deps.showNotice) deps.showNotice(deps.notice)
  return true
}

export { resolveRoundModel, shouldTerminateForModelSwitch } from '@ihui/shared/chat/model-switch'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
