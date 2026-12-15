/**
 * 必填环境变量的统一读取 —— 缺了就 exit 2,绝不用内置默认值顶替。
 *
 * 立因(2026-12-15,§0.6):apply-realistic-pricing / grant-ihui-superuser /
 * relay-reencrypt-keys / verify-model-catalog 四份 requireEnv 逐字同体。
 */

/**
 * @param {string} name 环境变量名
 * @returns {string} 去空白后的值(调用方无需再判空)
 */
export function requireEnv(name) {
  const value = (process.env[name] ?? '').trim()
  if (!value) {
    console.error(`❌ 缺少环境变量 ${name}:请显式配置后再运行(拒绝使用内置默认连接串)。`)
    process.exit(2)
  }
  return value
}