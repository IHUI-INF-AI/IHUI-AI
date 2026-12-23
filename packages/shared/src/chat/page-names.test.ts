// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  entityIdFromPath,
  isIhuiWebHost,
  knownPageNameFromPath,
  PAGE_NAMES,
  pageNameFromPath,
} from './page-names'

describe('pageNameFromPath', () => {
  it('精确命中优先', () => {
    expect(pageNameFromPath('/orders')).toBe('订单')
    expect(pageNameFromPath('/admin/relay/logs')).toBe('调用日志')
  })

  it('带查询串与尾斜杠不影响命中', () => {
    expect(pageNameFromPath('/orders/?page=2')).toBe('订单')
    expect(pageNameFromPath('/assets/recharge#top')).toBe('资产')
  })

  it('最长前缀命中:更深子页继承父页名', () => {
    expect(pageNameFromPath('/admin/edu/course/pay/some-id')).toBe('课程付费')
    expect(pageNameFromPath('/admin/relay')).toBe('模型网关')
  })

  it('未登记路径:动态段退回父段页名,普通段可读化', () => {
    expect(pageNameFromPath('/orders/12345')).toBe('订单')
    expect(pageNameFromPath('/some-new-page')).toBe('some new page')
  })

  it('管理台未登记子页落到兜底名', () => {
    expect(pageNameFromPath('/admin/never-registered-page')).toBe('管理台')
  })

  it('表头/弹窗文案误值已修正(2026-12-05 人工复核)', () => {
    expect(PAGE_NAMES['/admin/online-users']).toBe('在线用户')
    expect(PAGE_NAMES['/admin/relay/channels']).toBe('渠道管理')
    expect(PAGE_NAMES['/admin/relay/auth-sessions']).toBe('授权会话管理')
    expect(PAGE_NAMES['/admin/revenue-stat']).toBe('营收统计')
    expect(PAGE_NAMES['/admin/user-stat']).toBe('用户统计')
    expect(PAGE_NAMES['/admin/visit-trend']).toBe('访问趋势')
    // 2026-12-11:/admin/post 是岗位管理,不是论坛帖子;旧值会让 AI 把人事页叫成帖子页。
    expect(PAGE_NAMES['/admin/post']).toBe('岗位管理')
    expect(PAGE_NAMES['/finance-accounting']).toBe('财务账套')
  })

  it('侧栏/页面标题改名后页名字典同步更新', () => {
    expect(PAGE_NAMES['/workspace']).toBe('工作空间')
    expect(PAGE_NAMES['/newsletter']).toBe('订阅周报')
    expect(PAGE_NAMES['/products']).toBe('数字产品')
    expect(PAGE_NAMES['/services']).toBe('专业服务')
    expect(PAGE_NAMES['/sponsor']).toBe('赞助支持')
    expect(PAGE_NAMES['/schedule']).toBe('任务调度')
    expect(PAGE_NAMES['/publish/history']).toBe('发布平台')
    expect(PAGE_NAMES['/mobile-dashboard']).toBe('移动面板')
    expect(PAGE_NAMES['/computer-use']).toBe('浏览器控制')
    expect(PAGE_NAMES['/agents']).toBe('AI应用')
  })

  it('页面名与页面实际标题对齐(2026-12-23)', () => {
    expect(PAGE_NAMES['/models']).toBe('模型市场')
    expect(PAGE_NAMES['/team-knowledge']).toBe('团队知识引擎')
    expect(PAGE_NAMES['/finance-ai']).toBe('财务助手')
    expect(PAGE_NAMES['/stock']).toBe('AI 股票分析')
    expect(PAGE_NAMES['/traders']).toBe('交易员入驻')
    expect(PAGE_NAMES['/student']).toBe('学员中心')
    expect(PAGE_NAMES['/voices']).toBe('声纹库')
    expect(PAGE_NAMES['/orchestration']).toBe('编排中心')
    expect(PAGE_NAMES['/personas']).toBe('人设中心')
    expect(PAGE_NAMES['/registry']).toBe('资源更新中心')
    expect(PAGE_NAMES['/repo-wiki']).toBe('代码仓库百科')
    expect(PAGE_NAMES['/figma-import']).toBe('设计稿转码')
    expect(PAGE_NAMES['/ai-career']).toBe('AI 生涯指导')
    expect(PAGE_NAMES['/letters']).toBe('私信')
    expect(PAGE_NAMES['/checkin']).toBe('签到助手')
    expect(PAGE_NAMES['/groups']).toBe('我的群组')
    expect(PAGE_NAMES['/invitations']).toBe('邀请有奖')
    expect(PAGE_NAMES['/subscriptions']).toBe('我的订阅')
    expect(PAGE_NAMES['/a2a']).toBe('智能体互联')
  })

  it('页面名与页面实际标题对齐(第二批)', () => {
    expect(PAGE_NAMES['/pricing']).toBe('价格方案')
    expect(PAGE_NAMES['/purchase']).toBe('购买 API')
    expect(PAGE_NAMES['/vip']).toBe('VIP 会员')
    expect(PAGE_NAMES['/knowledge-rag']).toBe('检索知识库')
    expect(PAGE_NAMES['/spec']).toBe('规格模式')
    expect(PAGE_NAMES['/plan']).toBe('计划模式')
    expect(PAGE_NAMES['/rules']).toBe('规则管理')
  })

  it('页面名与页面实际标题对齐(第三批)', () => {
    expect(PAGE_NAMES['/news/blog']).toBe('技术博客')
    expect(PAGE_NAMES['/news/articles']).toBe('AI 技术文章')
    expect(PAGE_NAMES['/comments']).toBe('我的评论')
    expect(PAGE_NAMES['/edu-ai/certification']).toBe('教师 AI 认证')
    expect(PAGE_NAMES['/community/asks']).toBe('社区问答')
    expect(PAGE_NAMES['/enterprise']).toBe('企业服务')
  })

  it('字典无重复值污染(纯提示语不得当页名)', () => {
    const forbidden =
      /[?？]$|^(加载失败|操作失败|确认删除|请选择|暂无|提交|保存|确定|取消|失败|成功)$/
    const bad = Object.entries(PAGE_NAMES).filter(([, name]) => forbidden.test(name))
    expect(bad).toEqual([])
  })
})

describe('knownPageNameFromPath', () => {
  it('字典命中的精确/最长前缀路径返回中文名', () => {
    expect(knownPageNameFromPath('/orders')).toBe('订单')
    expect(knownPageNameFromPath('/orders/12345')).toBe('订单')
    expect(knownPageNameFromPath('/admin/edu/course/pay/some-id')).toBe('课程付费')
  })

  it('未登记路径返回 null,不吐末段可读化的英文词', () => {
    expect(knownPageNameFromPath('/circle')).toBeNull()
    expect(knownPageNameFromPath('/some-new-page')).toBeNull()
  })

  it('与 pageNameFromPath 同口径处理 query/hash/尾斜杠', () => {
    expect(knownPageNameFromPath('/assets?tab=zhihui-value')).toBe('资产')
    expect(knownPageNameFromPath('/assets/#top')).toBe('资产')
  })
})

describe('entityIdFromPath', () => {
  it('父路径命中字典且末段像 ID 才取', () => {
    expect(entityIdFromPath('/orders/12345')).toBe('12345')
    expect(entityIdFromPath('/chat/3f2504e0-4f89-11d3-9a0c-0305e82c3301')).toBe(
      '3f2504e0-4f89-11d3-9a0c-0305e82c3301',
    )
  })

  it('静态子页的普通英文段不当记录 ID', () => {
    expect(entityIdFromPath('/settings/devices')).toBeNull()
    expect(entityIdFromPath('/admin/relay/logs')).toBeNull()
  })

  it('父路径不在字典里不猜', () => {
    expect(entityIdFromPath('/some-new-page/12345')).toBeNull()
  })

  it('根路径与单段路径返回 null', () => {
    expect(entityIdFromPath('/')).toBeNull()
    expect(entityIdFromPath('/orders')).toBeNull()
  })
})

describe('isIhuiWebHost', () => {
  it('生产域与子域、本机开发域都算自家站点', () => {
    expect(isIhuiWebHost('aizhs.top')).toBe(true)
    expect(isIhuiWebHost('app.aizhs.top')).toBe(true)
    expect(isIhuiWebHost('localhost')).toBe(true)
    expect(isIhuiWebHost('127.0.0.1')).toBe(true)
  })

  it('外部域名不算', () => {
    expect(isIhuiWebHost('example.com')).toBe(false)
    expect(isIhuiWebHost('evilaizhs.top')).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

