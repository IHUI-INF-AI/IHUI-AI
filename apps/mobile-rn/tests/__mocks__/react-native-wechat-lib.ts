// react-native-wechat-lib:真实包带 Flow `typeof` 语法,被 Vitest 外部化后 Node 解析失败。
// 测试态统一走轻量替身:默认视为未安装微信 SDK,由测试按需 mock `src/lib/wechat`。
export async function registerApp(_appId: string, _universalLink?: string): Promise<boolean> {
  return false
}
export async function isWXAppInstalled(): Promise<boolean> {
  return false
}
export async function sendAuthRequest(_scope: string, _state?: string): Promise<unknown> {
  throw new Error('wechat sdk unavailable in tests')
}
export async function shareWebpage(_payload: Record<string, unknown>): Promise<unknown> {
  throw new Error('wechat sdk unavailable in tests')
}
export function addListener(): { remove: () => void } {
  return { remove: () => {} }
}