// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top

/**
 * 生成式应用平台共享契约。
 *
 * 消费方：
 * - apps/api：请求校验、数据投影
 * - apps/web：AppSpec 渲染、方案卡、权限清单
 * - apps/ai-service：工具参数与结果结构
 *
 * 本模块只放纯类型和 zod schema，不依赖 DOM、数据库或平台 API。
 */
export * from './types'
