// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 账号密码重置脚本。
 *
 * 用法: pnpm --filter @ihui/api reset:admin-password --account <name> --generate --yes
 *       完整参数见 --help(USAGE 常量)。
 *
 * 安全护栏(缺一不可):
 *   - 必须 --yes:缺少时打印「用户未确认」并拒绝退出,防误操作;
 *   - NODE_ENV=production 必须显式 --force:否则打印「生产环境」并拒绝退出。
 *
 * 注意: 2026-12-22 起数据库触发器冻结内置管理员 password_hash,只认事务内会话开关
 *       ihui.admin_password_reset=on;本脚本在同一事务内 set_config(..., true) 放行。
 *       若遇到旧版触发器仍拒绝,才降级 DISABLE TRIGGER <保护触发器> → UPDATE → ENABLE。
 *
 * 流程:
 * 1. 解析 args → 校验护栏(--help 立即返回,不触库)
 * 2. 取得新密码(--generate 随机生成 或 --password 指定),用 hashPassword(argon2id)生成 hash
 * 3. 事务内置位运维开关并 UPDATE;若仍失败(旧触发器),走降级路径:
 *    DISABLE TRIGGER <保护触发器> → UPDATE → ENABLE TRIGGER <保护触发器>
 * 4. 查询目标用户名+邮箱确认,打印结果
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { isFlagValueToken } from './script-args.js'
import 'dotenv/config'
// 带值旗标取值口径(G-322):紧邻 token 必须非空且不以 `-` 开头。本地副本与
// scripts/lib/flag-value.mjs 的 isFlagValueToken 逐字同源 —— apps/api→repo-tooling 被
// config/architecture-policy.yaml 禁止(D1/D2/D3),消依赖优先;语义变更须两处同改。

/**
 * CLI 参数解析。
 *
 * 本脚本直接改写 admin 的密码哈希,属高危运维动作,因此内置两道硬护栏:
 *   1) NODE_ENV=production 时必须额外显式 --force,否则一律拒绝;
 *   2) 必须显式 --yes 确认,否则打印「用户未确认」并拒绝。
 * 护栏判定全部发生在惰性加载数据库/argon2 之前,确保 --help 与拒绝路径
 * 零副作用(CI 冒烟环境无 DATABASE_URL 也能跑通)。
 */
type CliOptions = {
  help: boolean
  account: string
  password?: string
  generate: boolean
  yes: boolean
  force: boolean
}

const USAGE = `用法: pnpm --filter @ihui/api reset:admin-password [选项]

重置指定账号的密码(argon2id 哈希写回 users.password_hash)。

选项:
  --help, -h            打印本用法说明并退出
  --account <name>      目标账号用户名(默认: admin)
  --password <pwd>      指定明文新密码
  --generate, -g        随机生成 24 位强密码并打印(优先于 --password)
  --yes, -y             确认执行(缺少时一律拒绝,防误操作)
  --force, -f           允许在 NODE_ENV=production 下执行

示例:
  pnpm --filter @ihui/api reset:admin-password --account admin --generate --yes
  pnpm --filter @ihui/api reset:admin-password --password 'MyP@ssw0rd' --yes

注意: 2026-12-22 起内置管理员密码由数据库触发器冻结,唯一合法写入口是本运维命令
      (事务内 ihui.admin_password_reset=on)。HTTP 接口一律 403,不得绕过本脚本直改库。`

function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    help: false,
    account: 'admin',
    generate: false,
    yes: false,
    force: false,
  }

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    switch (arg) {
      case '--help':
      case '-h':
        opts.help = true
        break
      case '--account': {
        // G-322:`--account --generate` 不得把 --generate 吞成账号名并顺带把 --generate 丢掉,
        // 值无效即 exit 2 点名(与"未知参数"同一退出档)。
        const tok = argv[i + 1]
        if (!isFlagValueToken(tok)) {
          process.stderr.write(
            `--account 需要一个账号名 —— 紧邻的 token 实得:${tok === undefined ? '(其后没有任何参数)' : JSON.stringify(tok)}(不得吞掉相邻旗标)\n`,
          )
          process.exit(2)
        }
        opts.account = tok
        i++
        break
      }
      case '--password': {
        const tok = argv[i + 1]
        if (!isFlagValueToken(tok)) {
          process.stderr.write(
            `--password 需要一个明文密码 —— 紧邻的 token 实得:${tok === undefined ? '(其后没有任何参数)' : JSON.stringify(tok)}(不得吞掉相邻旗标)\n`,
          )
          process.exit(2)
        }
        opts.password = tok
        i++
        break
      }
      case '--generate':
      case '-g':
        opts.generate = true
        break
      case '--yes':
      case '-y':
        opts.yes = true
        break
      case '--force':
      case '-f':
        opts.force = true
        break
      default:
        // 兼容旧用法:首个位置参数视为明文新密码
        if (arg && !arg.startsWith('-') && opts.password === undefined) {
          opts.password = arg
        }
        break
    }
  }

  return opts
}

/** 生成含大小写/数字/符号的随机强密码(避开易混淆字符) */
function generatePassword(length = 24): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const lower = 'abcdefghijkmnopqrstuvwxyz'
  const digits = '23456789'
  const symbols = '!@#$%^&*()-_=+[]{}'
  const all = upper + lower + digits + symbols

  // 先各取一位保证四类字符齐全,再补足长度,最后整体洗牌
  const chars = [
    upper[Math.floor(Math.random() * upper.length)]!,
    lower[Math.floor(Math.random() * lower.length)]!,
    digits[Math.floor(Math.random() * digits.length)]!,
    symbols[Math.floor(Math.random() * symbols.length)]!,
  ]
  while (chars.length < length) {
    chars.push(all[Math.floor(Math.random() * all.length)]!)
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[chars[i], chars[j]] = [chars[j]!, chars[i]!]
  }
  return chars.join('')
}


async function main() {
  const opts = parseArgs(process.argv.slice(2))

  if (opts.help) {
    console.info(USAGE)
    return
  }

  // 护栏 1:生产环境需额外 --force(优先判定 —— 生产环境绝不轻易触碰)
  if (process.env.NODE_ENV === 'production' && !opts.force) {
    console.error('[reset-admin-password] 拒绝执行:检测到生产环境(NODE_ENV=production)。')
    console.error('[reset-admin-password] 生产环境重置密码须显式追加 --force 才允许。')
    process.exit(1)
  }

  // 护栏 2:必须显式 --yes 确认
  if (!opts.yes) {
    console.error('[reset-admin-password] 用户未确认:缺少 --yes。')
    console.error('[reset-admin-password] 该操作会直接改写密码哈希,确认后请追加 --yes 重跑。')
    console.error(USAGE)
    process.exit(1)
  }

  const plain = opts.generate ? generatePassword() : opts.password
  if (!plain) {
    console.error('[reset-admin-password] 缺少新密码:请用 --password <pwd> 或 --generate 指定。')
    process.exit(1)
  }

  // 惰性加载:上面所有早退路径都不加载数据库 / argon2 原生模块
  const [{ hashPassword }, { db }, { users }, { eq, sql }] = await Promise.all([
    import('../src/utils/password-crypto.js'),
    import('../src/db/index.js'),
    import('@ihui/database'),
    import('drizzle-orm'),
  ])

  const target = opts.account
  // 2026-12-22:内置管理员 password_hash 已被数据库触发器冻结(仅认事务内会话开关),
  // 官方重置脚本是唯一合法写入口:在同一事务里 set_config(..., true) 打开开关再 UPDATE,
  // 事务结束自动失效,不会给连接池留下持久放行状态。
  const updateAdminPassword = (hash: string) =>
    db.transaction(async (tx) => {
      await tx.execute(sql`SELECT set_config('ihui.admin_password_reset', 'on', true)`)
      await tx
        .update(users)
        .set({ passwordHash: hash, updatedAt: new Date() })
        .where(eq(users.username, target))
    })

  console.info(`[reset-admin-password] 开始重置 "${target}" 密码...`)
  if (opts.generate) {
    console.info(`[reset-admin-password] 已生成随机新密码: ${plain}`)
  }

  const hash = await hashPassword(plain)

  try {
    await updateAdminPassword(hash)
    console.info('[reset-admin-password] 事务内运维开关已放行,UPDATE 成功')
  } catch (e) {
    console.warn(`[reset-admin-password] 事务内 UPDATE 失败,走降级路径(禁用触发器): ${errorMessage(e)}`)
    // 2026-09-14 修复(生产实测):原实现用 `DISABLE TRIGGER ALL`,但 users 表带有外键约束触发器
    // (RI_ConstraintTrigger_a_*,属 system trigger),仅超级用户可禁用 → 应用角色必然报
    // `permission denied: "RI_ConstraintTrigger_a_xxx" is a system trigger`(SQLSTATE 42501),
    // 降级路径从未跑通,导致生产上无法轮换系统管理员口令。实测:ALL 形式 100% 失败、具名形式成功。
    // 故改为只禁用本表自有的保护触发器(不动 search_vector 触发器,减少影响面)。
    const IMMUTABLE_TRIGGERS = [
      'users_system_admin_immutable_update',
      'users_system_admin_immutable_delete',
    ]
    const setTrigger = (t: string, action: 'DISABLE' | 'ENABLE') =>
      db.execute(sql.raw(`ALTER TABLE users ${action} TRIGGER ${t}`))
    let disabledAny = false
    for (const t of IMMUTABLE_TRIGGERS) {
      try {
        await setTrigger(t, 'DISABLE')
        disabledAny = true
      } catch (de) {
        console.warn(`[reset-admin-password] 禁用触发器 ${t} 失败: ${errorMessage(de)}`)
      }
    }
    if (!disabledAny) throw new Error('无法禁用系统管理员保护触发器,降级路径不可用')
    try {
      await updateAdminPassword(hash)
      console.info('[reset-admin-password] 降级路径 UPDATE 成功')
    } finally {
      for (const t of IMMUTABLE_TRIGGERS) {
        try {
          await setTrigger(t, 'ENABLE')
        } catch (re) {
          console.error(
            `[reset-admin-password] 严重:恢复触发器 ${t} 失败,users 的系统管理员保护可能仍处禁用态,需立即人工核查! ${errorMessage(re)}`,
          )
          throw re
        }
      }
      console.info('[reset-admin-password] 已重新 ENABLE 保护触发器')
    }
  }

  const [admin] = await db
    .select({ username: users.username, email: users.email })
    .from(users)
    .where(eq(users.username, target))
    .limit(1)

  if (!admin) {
    console.error(`[reset-admin-password] 失败:未找到 ${target} 用户`)
    process.exit(1)
  }

  console.info(`[reset-admin-password] 成功 ✓`)
  console.info(`  username: ${admin.username}`)
  console.info(`  email:    ${admin.email ?? '(空)'}`)
  process.exit(0)
}

main().catch((e: unknown) => {
  console.error(`[reset-admin-password] 失败: ${errorMessage(e)}`)
  process.exit(1)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
