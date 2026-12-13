// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'

import { vueToNextRedirects } from '../src/config/redirects.config'

/**
 * 页面治理 V2 的跳转锁(2026-12-08):
 * - 只允许真正同能力的根路径归一，不能把知识库/个人中心/教师教务按清单旧目标合掉；
 * - /skills-market 根路径归一到 /skills/market，收益/购买子路由不受影响；
 * - /m/master 是旧手机别名，由 proxy 308 到 /master，不进全局 redirect 表。
 */
describe('页面治理 V2 跳转边界', () => {
  const bySource = new Map(vueToNextRedirects.map((r) => [r.source, r.destination]))

  it('/skills-market 根路径统一到完整市场首页', () => {
    expect(bySource.get('/skills-market')).toBe('/skills/market')
  })

  it('技能市场子路由不被根路径规则吞掉', () => {
    expect(bySource.has('/skills-market/earnings')).toBe(false)
    expect(bySource.has('/skills-market/purchases')).toBe(false)
    expect(bySource.has('/skills-market/[id]')).toBe(false)
  })

  it('知识库与记忆检索保持两条能力面，不做互跳', () => {
    expect(bySource.has('/knowledge-base')).toBe(false)
    expect(bySource.has('/knowledge')).toBe(false)
    expect(bySource.has('/knowledge-rag')).toBe(false)
  })

  it('会员中心根路径落到看板，个人中心保持独立', () => {
    // /member 没有根 page.tsx，若不重定向会直接 404；看板是会员中心唯一总入口。
    expect(bySource.get('/member')).toBe('/member/dashboard')
    expect(bySource.has('/member/dashboard')).toBe(false)
    expect(bySource.has('/user/profile')).toBe(false)
  })

  it('教师教务不被并到后台管理员路由', () => {
    expect(bySource.has('/edu/edu-management/attendance')).toBe(false)
    expect(bySource.has('/edu/edu-management/grades')).toBe(false)
  })

  it('聊天与总管是两条产品面，不做路由合并', () => {
    expect(bySource.has('/chat')).toBe(false)
    expect(bySource.has('/chat/history')).toBe(false)
    expect(bySource.has('/master')).toBe(false)
  })

  it('手机旧别名交给 proxy，308 到 /master', () => {
    expect(bySource.has('/m/master')).toBe(false)
  })

  it('同能力的学习地图与我的评论只保留一个入口', () => {
    expect(bySource.get('/learn/map')).toBe('/edu-ai/map')
    expect(bySource.get('/student/my-comments')).toBe('/comments')
  })

  it('个人中心同主题内容页只保留学员中心实现', () => {
    expect(bySource.get('/user/articles')).toBe('/student/my-articles')
    expect(bySource.get('/user/ask')).toBe('/student/my-asks')
    expect(bySource.get('/user/circle')).toBe('/student/my-circles')
    expect(bySource.get('/user/resource')).toBe('/student/my-resources')
    // 个人中心独有的账号/社交页不能跟着被并走
    expect(bySource.has('/user/profile')).toBe(false)
    expect(bySource.has('/user/comment')).toBe(false)
    expect(bySource.has('/user/fans')).toBe(false)
  })

  it('教育报表只保留有真实接口与真实字段的页面', () => {
    expect(bySource.get('/admin/edu/learn/progress')).toBe('/admin/edu/reports/lessonstudy')
    expect(bySource.get('/admin/edu/learn/ranking')).toBe('/admin/edu/reports/memberstudy')
  })

  it('个人学习/考试与会员四页只保留功能更完整的真页', () => {
    expect(bySource.get('/user/learn-record')).toBe('/student/my-lessons')
    expect(bySource.get('/user/exam')).toBe('/member/exam/record')
    expect(bySource.get('/member/favorites')).toBe('/favorites')
    expect(bySource.get('/member/feedback')).toBe('/feedback')
    expect(bySource.get('/member/help')).toBe('/help')
    expect(bySource.get('/member/settings')).toBe('/settings')
  })

  it('课程与证书旧入口一跳到位,不再经过中间跳转壳', () => {
    expect(bySource.get('/courses')).toBe('/learn')
    expect(bySource.get('/edu/learn')).toBe('/learn')
    expect(bySource.get('/edu/courses')).toBe('/learn')
    expect(bySource.get('/edu/certificates')).toBe('/certificate/verify')
  })

  it('无后端且无导航的消息模板页归一到真实短信模板页', () => {
    expect(bySource.get('/admin/message-templates')).toBe('/admin/sms')
  })

  it('支付订单死页归一到唯一订单管理页', () => {
    expect(bySource.get('/admin/shop/payments')).toBe('/admin/orders')
  })

  it('薄仪表板统计归一到 BI 仪表板', () => {
    expect(bySource.get('/admin/dashboard-stat')).toBe('/admin/bi-dashboard')
  })

  it('脱离上下文的工单回复页归一到工单管理', () => {
    expect(bySource.get('/admin/ticket-reply')).toBe('/admin/ticket')
  })

  it('旧后台页目录已删除，不再保留兼容跳转', () => {
    for (const path of [
      '/admin/resource/tag',
      '/admin/resource-tag',
      '/admin/resource-product',
      '/admin/agent-rule',
      '/admin/agent-rule-param',
      '/admin/user-center',
    ]) {
      expect(bySource.has(path)).toBe(false)
    }
  })

  it('旧后台页目录不得回潮', () => {
    for (const dir of ['resource-product', 'resource-tag', 'agent-rule', 'user-center']) {
      expect(existsSync(`app/(main)/admin/${dir}`)).toBe(false)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
