// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:placeholder

/**
 * 从已读入的 `.env` 文本里取一个变量。
 *
 * 立因（2026-12-15 重复实现治理·第 57 批）：seed-free-key-pool.mjs 与
 * seed-free-providers.mjs 各带一份逐字相同的 readEnv（正则逐行匹配 + 缺值即抛 +
 * trim）。两条种子脚本读的是同一份 `apps/api/.env`，正则口径必须同源 —— 一条把
 * `KEY=` 当缺失、另一条当空值，就会一个报错一个连库失败，故障现象完全不同。
 *
 * 抽出来的只是「解析规则」：文件在哪、怎么读，仍由调用方决定（它们各自有
 * 自己的路径推导与错误文案上下文）。
 */
export function readEnvValue(envContent, key, envPath) {
  const m = envContent.match(new RegExp(`^${key}=(.+)$`, 'm'))
  if (!m) throw new Error(`缺少环境变量 ${key}(从 ${envPath} 读取失败)`)
  return m[1].trim()
}