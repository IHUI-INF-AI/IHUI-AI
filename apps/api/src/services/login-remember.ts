// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 登录偏好（自动登录 / 自动续期）唯一读写口。
 *
 * 自动登录不能只停在设置页布尔值：登录、续期、改偏好三条链路都要按同一份偏好
 * 决定 httpOnly 凭证是 30 天（remember=true）还是仅当前浏览器会话（remember=false）。
 */
import { findUserPreferences, upsertUserPreference } from '../db/user-preferences-queries.js'

const SECURITY_GROUP = 'security'

export interface LoginPreferences {
  autoLogin: boolean
  autoRenew: boolean
}

/**
 * 解析用户登录偏好。autoLogin / autoRenew 无记录都默认 true：
 * 与签发凭证的实际默认（未保存偏好发 30 天）保持同一口径，设置页不再显示成关闭。
 * 只有用户显式存了 '0' 才表示关闭。
 */
export function parseLoginPreferences(
  list: { key: string; value: string | null }[],
): LoginPreferences {
  const map = new Map(list.map((r) => [r.key, r.value]))
  const autoLoginRaw = map.get('autoLogin')
  const autoLogin = autoLoginRaw === undefined ? true : autoLoginRaw === '1'
  const autoRenewRaw = map.get('autoRenew')
  const autoRenew = autoRenewRaw === undefined ? true : autoRenewRaw === '1'
  return { autoLogin, autoRenew }
}

export async function readLoginPreferences(userId: string): Promise<LoginPreferences> {
  const { list } = await findUserPreferences(userId, SECURITY_GROUP)
  return parseLoginPreferences(list)
}

/**
 * 读取用户是否显式存过「自动登录」偏好：true/false，未存过返回 null。
 * 登录签发需要区分「用户明确关掉」与「从未选择」——后者必须沿用改造前的 30 天行为，
 * 否则扫码/验证码/第三方等不传 autoLogin 的登录会把老用户和新用户一并降成会话态。
 */
export async function readStoredAutoLoginPreference(userId: string): Promise<boolean | null> {
  const { list } = await findUserPreferences(userId, SECURITY_GROUP)
  const row = list.find((r) => r.key === 'autoLogin')
  if (!row) return null
  return row.value === '1'
}

export async function saveAutoLoginPreference(userId: string, autoLogin: boolean): Promise<void> {
  await upsertUserPreference(userId, SECURITY_GROUP, 'autoLogin', autoLogin ? '1' : '0')
}

/**
 * 解析本次登录应不应该发长期凭证：
 * - 调用方显式传入（账号密码登录页的勾选）→ 以本次选择为准并落库；
 * - 未传（扫码/验证码/第三方/续期）→ 读取该用户已保存的偏好；
 *   从未保存过偏好时默认 30 天，保持与改造前一致，不能把老用户/新绑定的扫码登录降成会话态。
 */
export async function resolveLoginRemember(
  userId: string,
  explicitAutoLogin?: boolean,
): Promise<boolean> {
  if (typeof explicitAutoLogin === 'boolean') {
    try {
      await saveAutoLoginPreference(userId, explicitAutoLogin)
    } catch {
      // 偏好落库失败不能阻断登录本身：本次仍按用户本次勾选决定凭证寿命。
    }
    return explicitAutoLogin
  }
  try {
    const stored = await readStoredAutoLoginPreference(userId)
    return stored ?? true
  } catch {
    // 读偏好失败时按「保持登录」兜底，避免一次库抖动把已有用户全部踢成会话态。
    return true
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
