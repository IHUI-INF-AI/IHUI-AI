// 生成式应用病毒扫描 · 真实 ClamAV INSTREAM 联调
// 用法：GEN_APP_CLAMAV_HOST=127.0.0.1 GEN_APP_CLAMAV_PORT=3310 node --import tsx scripts/gen-app-clamav-real-test.ts
import { scanGenAppAsset } from '../src/services/clamav-scanner.js'

const clean = Buffer.from('IHUI gen-app ClamAV real-engine probe\n', 'utf8')
const result = await scanGenAppAsset(clean)
console.log(
  JSON.stringify(
    {
      engineConfigured: Boolean(process.env.GEN_APP_CLAMAV_HOST),
      host: process.env.GEN_APP_CLAMAV_HOST ?? null,
      port: Number(process.env.GEN_APP_CLAMAV_PORT ?? 3310),
      ...result,
    },
    null,
    2,
  ),
)
process.exit(result.verdict === 'passed' ? 0 : 2)
