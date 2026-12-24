// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createHmac } from 'node:crypto'

/**
 * 内部服务回环 caller(e2e 脚本共用):GET 拼 query、非 GET 送 JSON,按 legacy 档签名身份。
 * 与 apps/api 的 internal-service-token 校验口径一致,三份临时 e2e 不再各抄一份。
 */
export function createInternalCaller({ port, token, adminId, tenant }) {
  return async function caller(method, requestPath, params) {
    const upper = method.toUpperCase()
    const qs =
      upper === 'GET' && Object.keys(params ?? {}).length
        ? `?${new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))}`
        : ''
    const url = `http://127.0.0.1:${port}/api${requestPath}${qs}`
    const ts = String(Math.floor(Date.now() / 1000))
    const sig = createHmac('sha256', token)
      .update(`legacy-v1\n${adminId}\n${ts}`, 'utf8')
      .digest('hex')
    const res = await fetch(url, {
      method: upper,
      headers: {
        'content-type': 'application/json',
        'x-internal-service-token': token,
        'x-user-id': adminId,
        'x-internal-service-timestamp': ts,
        'x-internal-service-signature': sig,
        'x-tenant-id': tenant,
      },
      body: upper === 'GET' ? undefined : JSON.stringify(params ?? {}),
    })
    const body = await res.json().catch(() => null)
    if (!res.ok)
      throw new Error(
        `${method} ${requestPath} → ${res.status} ${JSON.stringify(body)?.slice(0, 200)}`,
      )
    return body
  }
}

/** 薪酬/考勤 e2e 共用的清理顺序(先子表后主表,避免外键阻断)。 */
export function createHrCleanup({ sql, emp1, deptId }) {
  return async function cleanup() {
    await sql`DELETE FROM hr_payroll_item WHERE employee_id = ${emp1}::uuid`
    await sql`DELETE FROM hr_payroll_period WHERE period_month = '2026-11'`
    await sql`DELETE FROM hr_attendance_monthly WHERE employee_id = ${emp1}::uuid`
    await sql`DELETE FROM hr_attendance_daily WHERE employee_id = ${emp1}::uuid`
    await sql`DELETE FROM hr_attendance_record WHERE employee_id = ${emp1}::uuid`
    await sql`DELETE FROM hr_salary_config WHERE employee_id = ${emp1}::uuid`
    await sql`DELETE FROM hr_employee WHERE id = ${emp1}::uuid`
    await sql`DELETE FROM hr_department WHERE id = ${deptId}::uuid`
    await sql`DELETE FROM hr_attendance_rule WHERE department_id = ${deptId}::uuid`
  }
}
