// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 腾讯云模板审核状态 → 自动回填 .env（只在 StatusCode=0 已通过时写）
// 可重复执行：已是目标值则跳过；未通过则不动并如实报告。
import fs from 'node:fs';
import crypto from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ENVS = [join(REPO_ROOT, 'apps', 'api', '.env')];

// 本次申请的模板 → env 键映射（注意：验证码单变量模板不配给 _REGISTER，
// 注册承诺 10 分钟有效，与本模板"5 分钟内有效"文案不符，注册走阿里云 SMS_491200014）
const MAP = [
  { id: 2796417, name: '通知-账号绑定成功', keys: ['TENCENT_SMS_TEMPLATE_NOTICE_BINDING_SUCCESS'] },
  { id: 2796418, name: '通知-新设备登录', keys: ['TENCENT_SMS_TEMPLATE_NOTICE_NEW_DEVICE'] },
  { id: 2796422, name: '通知-密码已修改', keys: ['TENCENT_SMS_TEMPLATE_NOTICE_PASSWORD_CHANGED'] },
  { id: 2796419, name: '通知-系统维护', keys: ['TENCENT_SMS_TEMPLATE_NOTICE_MAINTENANCE'] },
  {
    id: 2796420,
    name: '验证码-登录注册单变量',
    keys: [
      'TENCENT_SMS_TEMPLATE_CODE',
      'TENCENT_SMS_TEMPLATE_CODE_LOGIN',
      'TENCENT_SMS_TEMPLATE_CODE_RESET',
      'TENCENT_SMS_TEMPLATE_CODE_PHONE_BINDING',
    ],
  },
];

function loadEnv(p) {
  const vals = {};
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line);
    if (!m) continue;
    vals[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
  }
  return vals;
}
const vals = loadEnv(ENVS[0]);

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const hmac = (k, s) => crypto.createHmac('sha256', k).update(s).digest();
async function tc(action, payloadObj) {
  const host = 'sms.tencentcloudapi.com';
  const payload = JSON.stringify(payloadObj);
  const timestamp = Math.floor(Date.now() / 1000);
  const date = new Date(timestamp * 1000).toISOString().slice(0, 10);
  const canonicalRequest = `POST\n/\n\ncontent-type:application/json; charset=utf-8\nhost:${host}\n\ncontent-type;host\n${sha256(payload)}`;
  const stringToSign = `TC3-HMAC-SHA256\n${timestamp}\n${date}/sms/tc3_request\n${sha256(canonicalRequest)}`;
  const kDate = hmac('TC3' + vals.TENCENT_SMS_SECRET_KEY, date);
  const kService = hmac(kDate, 'sms');
  const kSigning = hmac(kService, 'tc3_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');
  const res = await fetch(`https://${host}/`, {
    method: 'POST',
    headers: {
      Authorization: `TC3-HMAC-SHA256 Credential=${vals.TENCENT_SMS_SECRET_ID}/${date}/sms/tc3_request, SignedHeaders=content-type;host, Signature=${signature}`,
      'Content-Type': 'application/json; charset=utf-8',
      Host: host, 'X-TC-Action': action, 'X-TC-Version': '2021-01-11',
      'X-TC-Timestamp': String(timestamp), 'X-TC-Region': vals.TENCENT_SMS_REGION || 'ap-guangzhou',
    },
    body: payload,
  });
  return JSON.parse(await res.text());
}

function setKey(file, key, value) {
  let text = fs.readFileSync(file, 'utf8');
  const re = new RegExp(`^\\s*${key}\\s*=.*$`, 'm');
  if (re.test(text)) {
    const cur = re.exec(text)[0];
    if (cur.trim() === `${key}=${value}`) return 'unchanged';
    text = text.replace(re, `${key}=${value}`);
    fs.writeFileSync(file, text, 'utf8');
    return `updated(${cur.trim()})`;
  }
  if (!text.endsWith('\n')) text += '\n';
  text += `${key}=${value}\n`;
  fs.writeFileSync(file, text, 'utf8');
  return 'added';
}

const t = await tc('DescribeSmsTemplateList', { International: 0, TemplateIdSet: [] });
const list = (t.Response ?? t).DescribeTemplateStatusSet ?? [];
const byId = new Map(list.map((x) => [x.TemplateId, x]));

console.log('模板ID | 名称 | 状态 | 动作');
console.log('-------|------|------|------');
for (const m of MAP) {
  const row = byId.get(m.id);
  const st = row ? row.StatusCode : 'NOT_FOUND';
  const pass = st === 0;
  let act = pass ? '' : `跳过(StatusCode=${st},审核中/未通过)`;
  if (pass) {
    for (const f of ENVS) {
      for (const k of m.keys) {
        const r = setKey(f, k, String(m.id));
        act += `${f.split('/').slice(-3).join('/')}:${k}=${r}; `;
      }
    }
  }
  console.log(`${m.id} | ${m.name} | ${st} | ${act || '-'}`);
}

console.log('\n=== 回填后校验（生产 .env）===');
const v2 = loadEnv(ENVS[0]);
for (const m of MAP) for (const k of m.keys) console.log(`${k}=${v2[k] || '(空)'}`);
console.log(`TENCENT_SMS_TEMPLATE_CODE_REGISTER=${v2.TENCENT_SMS_TEMPLATE_CODE_REGISTER || '(空,走阿里云10分钟模板)'}`);
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
