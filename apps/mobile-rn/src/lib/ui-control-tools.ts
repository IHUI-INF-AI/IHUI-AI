// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 端内只负责注入本端族名:判断逻辑与关键词表在 @ihui/shared/utils/app-control-intent
import {
  API_CONTROL_TOOLS as SHARED_API_CONTROL_TOOLS,
  CANVAS_CONTROL_TOOLS,
  createAppControlToolSelector,
} from '@ihui/shared/utils/app-control-intent'

/**
 * RN 端的 UI 操控工具族(2026-09-21 立)。
 *
 * 七个动作与 web 同名同义:describe / navigate / read / invoke / click / fill / submit。
 * 定位机理不同 —— RN 无同源 DOM,click/fill/submit 打在 ui-field-registry 登记的控件上
 * (组件挂载时交出 onPress / 写入通道才会在表里),没通道就如实失败。
 * (与 ai-service `ui_action_bridge._FAMILIES['mobile']` 的注册面严格一致,漂移由双端测试互校)
 */
export const MOBILE_UI_CONTROL_TOOLS = [
  'mobile_ui_describe',
  'mobile_ui_read',
  'mobile_ui_navigate',
  'mobile_ui_invoke',
  'mobile_ui_click',
  'mobile_ui_fill',
  'mobile_ui_submit',
] as const

/** 后端能力入口工具(服务端执行,与端无关,故与 web / 小程序端同名;词表唯一源在 shared) */
export const API_CONTROL_TOOLS = SHARED_API_CONTROL_TOOLS

/**
 * 「操控本站」意图 → 本次请求要带的工具名。
 *
 * 为什么必须在客户端带:`apps/ai-service/app/routers/llm.py` 的 tool loop 入口是
 * `if req.agent_tools and chat_mode != "ask"` —— 不带就根本不进工具链,端侧桥写得再完整也是死代码。
 * 而普通问答恒带工具会把首字延迟拖进一整轮 tool 往返(web 端 2026-08-29 为此改成按需携带)。
 *
 * 只产出本端族名:api 按 category 一对一择端,把 `web_ui_*` 发给 RN 等于让模型去操控另一台设备。
 */
export const uiControlToolsFor = createAppControlToolSelector({
  ui: MOBILE_UI_CONTROL_TOOLS,
  api: API_CONTROL_TOOLS,
  canvas: CANVAS_CONTROL_TOOLS,
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
