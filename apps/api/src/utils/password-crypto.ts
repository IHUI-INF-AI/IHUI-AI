// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 国安级密码哈希工具(argon2id + bcrypt 兼容)。
 *
 * 设计目标:
 * - 新密码用 argon2id(抗 GPU/ASIC 攻击,OWASP 2023 推荐)
 * - 老密码用 bcrypt(通过前缀 $2a$/$2b$ 识别),登录成功后自动升级到 argon2id
 * - 平滑迁移:无需强制重置密码,登录时透明升级
 *
 * argon2id 参数(OWASP 2023 推荐):
 * - type: argon2id(混合抗侧信道 + 抗 GPU)
 * - memoryCost: 19456 KiB(19 MB,OWASP 最小值)
 * - timeCost: 2(迭代次数)
 * - parallelism: 1(单线程,防 DoS)
 *
 * 安全保证:
 * - argon2id 自带 salt(每用户独立,无需全局 salt)
 * - 恒定时间比较(argon2.verify 内部实现)
 * - 哈希输出含算法参数,可未来平滑升级到更强算法
 */
import bcrypt from 'bcryptjs'
import { hash as argon2Hash, verify as argon2Verify, Algorithm } from '@node-rs/argon2'

/**
 * argon2 实现选型(2026-07-31 立,Windows 兼容性修复)。
 *
 * 问题:原 argon2@0.45.1 的 win32-x64 预编译文件打包错误(放了 Linux glibc 版本),
 * 在 Windows 上 require('argon2') 触发 0xC0000005 进程崩溃(try/catch 无法捕获),
 * 导致 api 完全无法启动,admin(argon2id 哈希)无法登录。
 *
 * 修复:改用 @node-rs/argon2(Rust 实现的 napi-rs 绑定,预编译文件覆盖
 * win32-x64/linux-x64/darwin-arm64 等全平台,Windows 可靠)。
 * 安全保证不变:argon2id 算法、OWASP 推荐参数、恒定时间比较。
 */

/** argon2id 参数(OWASP 2023 推荐,国安级标准) */
const ARGON2ID_OPTIONS = {
  algorithm: Algorithm.Argon2id,
  memoryCost: 19456, // 19 MB(OWASP 最小值,抗 GPU)
  timeCost: 2, // 2 次迭代
  parallelism: 1, // 单线程(防 DoS)
} as const

/** 哈希算法版本(用于未来升级到更强算法时识别) */
export const HASH_VERSION = 2 // 1=bcrypt, 2=argon2id

/** bcrypt 哈希前缀(用于识别老密码) */
const BCRYPT_PREFIX_RE = /^\$2[abxy]\$/

/**
 * 判断哈希是否为 bcrypt(老密码)。
 * argon2id 哈希以 $argon2id$ 开头,bcrypt 以 $2a$/$2b$ 开头。
 */
export function isBcryptHash(hash: string): boolean {
  return BCRYPT_PREFIX_RE.test(hash)
}

/**
 * 判断哈希是否为 argon2id(新密码)。
 */
export function isArgon2Hash(hash: string): boolean {
  return hash.startsWith('$argon2id$')
}

/**
 * 哈希密码(新密码用 argon2id)。
 *
 * 用于:
 * - 用户注册
 * - 密码重置
 * - 密码修改
 *
 * 写入侧同样做首尾空白归一化(2026-12-04):校验侧既然宽容,写入侧就必须同口径,
 * 否则"注册时手滑多带一个尾空格"会永久写进哈希,日后靠宽容兜着 —— 能跑,但库里
 * 留着一批"真实口令与用户认知不一致"的记录,升级/迁移时全是坑。
 *
 * 一条护栏:归一化只削空白,若削完不足 8 位而原串够 8 位,说明那几位是空格凑出来的,
 * 按**原样**存 —— 宁可留一个带空格的口令,也不让"空格凑长度"变成合法弱口令。
 */
export async function hashPassword(password: string): Promise<string> {
  // 国安级:argon2id 替代 bcrypt(抗 GPU/ASIC 攻击)
  // @node-rs/argon2 全平台可用(含 Windows),无需降级
  const normalized = normalizePasswordInput(password)
  const usable = normalized.length > 0 && (normalized.length >= 8 || normalized.length === password.length)
  return argon2Hash(usable ? normalized : password, ARGON2ID_OPTIONS)
}

/**
 * 口令输入的**首尾空白归一化**(2026-12-04 机主定案)。
 *
 * 口径,别再"一刀切过滤空格":
 * - 中间空格 **一个都不动** —— `correct horse battery staple` 这类口令里的空格是有意义字符,
 *   拿掉它等于把别人的密码改成另一个密码;
 * - 只处理**首尾**空白:那是复制粘贴(从聊天/文档里带出来的尾随空格、`&#32;`)、
 *   输入法、移动端键盘自动补空格带来的噪音。密码框是掩码,用户肉眼看不见多出来的那一个,
 *   报错又只说"账号或密码错误",现场等同于"密码明明是对的却登不上"。
 *
 * 为什么归一化放在**校验层**而不是各路由:本仓有 20+ 个"校验用户输入的口令"的调用点
 * (登录 / 改密验旧 / 解锁 / 二次确认 …),逐个加 trim 必然漏,漏掉的那个就是下一个故障。
 * 校验层宽容、写入层不动 ⇒ 库里的旧哈希零迁移,存量密码带不带首尾空白都能登。
 */
export function normalizePasswordInput(password: string): string {
  // 用 trim() 而不是只去半角空格:首尾的 \t \n \r 同样是人眼不可见的噪音
  return password.trim()
}

/**
 * 验证密码(兼容 bcrypt + argon2id)。
 *
 * 用于:
 * - 用户登录
 * - 修改密码时校验旧密码
 *
 * 首尾空白宽容(2026-12-04):先按**原样**校验;仅当首尾确有空白且原样不匹配时,
 * 才用归一化后的串再校验一次。于是——
 * - 存量密码真带首尾空白的账号:原样那条就通过,行为零变化;
 * - 用户手输/粘贴多带了空格的:归一化那条通过,不再被判"密码错误";
 * - 提交串首尾没有空白的(绝大多数请求):只做一次推导,零额外开销。
 *
 * 自动升级:如果哈希是 bcrypt(老密码),验证成功后调用 shouldUpgradeHash 判断是否需要升级。
 * 调用方应在登录成功后调用 upgradeHashIfNeeded 完成透明迁移。
 *
 * 恒定时间比较:argon2.verify 和 bcrypt.compare 都是恒定时间(抗时序攻击)。
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  if (await verifyPasswordStrict(password, hash)) return true
  const normalized = normalizePasswordInput(password)
  // 没有可归一的空白,或归一化后成空串(全空白输入):不拿空串去撞哈希
  if (normalized === password || normalized.length === 0) return false
  return verifyPasswordStrict(normalized, hash)
}

/** 严格按原样校验一次(不做任何归一化)。
 *
 * 两个用途:
 * 1. 宽容匹配里"原样优先"的那一条腿;
 * 2. **机器录入的秘密**(OAuth client_secret 等)必须走这条 —— 那不是人用键盘敲进来的串,
 *    没有"粘贴多带一个空格"这回事,给它做归一化只会平白削掉一格熵。
 */
export async function verifyPasswordStrict(password: string, hash: string): Promise<boolean> {
  try {
    if (isArgon2Hash(hash)) {
      // 新密码:argon2id 验证(@node-rs/argon2 verify 接受 string,参数顺序 hash 在前)
      return await argon2Verify(hash, password)
    }
    if (isBcryptHash(hash)) {
      // 老密码:bcrypt 验证(兼容)
      return await bcrypt.compare(password, hash)
    }
    // 未知格式:SHA256 无盐?(member.ts 可能)或其他 — 用 bcrypt.compare 兜底
    return await bcrypt.compare(password, hash)
  } catch {
    // 任何异常都返回 false(防 oracle 攻击)
    return false
  }
}

/**
 * 登录口令的"等代价 + 等形状"出口已拆到 `utils/login-verify.ts`(2026-11-01):
 * 本仓有 6 份测试整片替换本模块,新增导出会把它们全部打成 `undefined` 调用(实测
 * tests/success-paths.test.ts 三条登录用例因此从 200/401 翻成 500)。编排层搬出去之后,
 * 本模块继续只管哈希算法本身。
/**
 * 判断密码哈希是否需要升级到 argon2id。
 * - bcrypt 哈希 → 需要升级
 * - argon2id 哈希 → 不需要升级
 */
export function shouldUpgradeHash(hash: string): boolean {
  return isBcryptHash(hash) || !isArgon2Hash(hash)
}

/**
 * 透明升级密码哈希(登录成功后调用)。
 *
 * 如果哈希是 bcrypt(老密码),用 argon2id 重新哈希并返回新哈希。
 * 调用方应将新哈希存入 DB,完成平滑迁移。
 *
 * 如果已经是 argon2id,返回 null(无需升级)。
 */
export async function upgradeHashIfNeeded(
  password: string,
  currentHash: string,
): Promise<string | null> {
  if (!shouldUpgradeHash(currentHash)) return null
  try {
    return await hashPassword(password)
  } catch {
    // 升级失败不影响登录(下次再试)
    return null
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
