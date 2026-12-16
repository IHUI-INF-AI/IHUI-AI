// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import { adminErrorRemedyOf } from '../../screens/AdminConsoleScreen'

/**
 * 后台错误卡分型（2026-12-16 真机复测补）。
 *
 * 真机实测：管理员未绑 TOTP 时，后台数据接口一律 403，屏上只有一段红字 + 一句
 * 「管理接口需要管理员账号；权限不足会被后端拒绝。」—— 账号明明是管理员，这句反而误导，
 * 且没有去处。这里把三类错误的出路钉住：
 *   ① 未绑 TOTP → security-center（渲染「去安全中心绑定 TOTP」按钮）；
 *   ② 公网网段策略拒绝 → network（已有中文解释，不叠权限不足话术）；
 *   ③ 其余错误 → none（保留通用说明）。
 */
describe('adminErrorRemedyOf：后台错误分型给出路', () => {
  it('管理员未绑 TOTP 的 403 归到安全中心', () => {
    expect(
      adminErrorRemedyOf(
        '管理员账号必须开启 TOTP 二次验证:请先在「安全设置」中绑定 TOTP,完成后再访问管理后台。',
      ),
    ).toBe('security-center')
  })

  it('公网网段策略拒绝不叠权限不足的通用话术', () => {
    expect(adminErrorRemedyOf('External network access not allowed for this route')).toBe('network')
  })

  it('其余错误走通用说明', () => {
    expect(adminErrorRemedyOf('接口返回失败')).toBe('none')
    expect(adminErrorRemedyOf('')).toBe('none')
  })
})