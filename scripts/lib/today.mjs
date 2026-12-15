/**
 * 本地日期串(YYYY-MM-DD)—— 脚本层单源。
 *
 * 立因(2026-12-15,§0.6):check-miniapp-interaction-hygiene / check-web-rn-copy-parity /
 * plan-row-conservation 三份 todayStr 逐字同体。用本地时区而不是 toISOString(UTC),
 * 否则东八区凌晨会落到前一天。
 */
export function todayStr() {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}