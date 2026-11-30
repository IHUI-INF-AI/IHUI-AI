// 生成式应用外部通知 · 真实邮件通道联调（一次，可指定收件人）
// 用法：node --import tsx scripts/gen-app-email-test.ts <to>
import 'dotenv/config'
import { sendEmail } from '../src/services/email-service.js'

const to = process.argv[2] ?? process.env.GEN_APP_EMAIL_TEST_TO
if (!to) throw new Error('usage: gen-app-email-test.ts <to>')

const result = await sendEmail({
  to,
  subject: '【智汇AI】生成式应用通知通道联调',
  text: '这是一次生成式应用外部通知通道的联调测试。收到即表示邮件投递链路可用。',
  html:
    '<p>这是一次生成式应用外部通知通道的联调测试。</p><p style="color:#64748b">收到即表示邮件投递链路可用。</p>',
  scene: 'gen_app_notify',
  metadata: { source: 'gen-app-email-test', at: new Date().toISOString() },
})
console.log(JSON.stringify({ to: to.replace(/(.)(.*)(@.*)/, '$1***$3'), ...result }, null, 2))
process.exit(result.sent ? 0 : 2)
