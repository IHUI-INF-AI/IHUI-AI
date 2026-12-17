// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//
// 生成式应用与资产原生屏：钉住同源接口、路由注册、以及「不内嵌 Web 工作区」。
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { ADMIN_DESKTOP_ONLY, ADMIN_PAGES } from '../src/screens/admin-pages.generated'

const ROOT = join(__dirname, '..')
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8')
const NAV = read('src/navigation/RootNavigator.tsx')

describe('AssetsScreen 原生资产总览', () => {
  const SCREEN = read('src/screens/AssetsScreen.tsx')

  it('聚合六类资产接口并跳原生能力页', () => {
    expect(SCREEN).toContain('/api/publish/accounts/me')
    expect(SCREEN).toContain('/api/publish/stats?days=30')
    expect(SCREEN).toContain('getArtifacts({ page: 1, pageSize: 1 })')
    expect(SCREEN).toContain('listKnowledgeBases({ page: 1, pageSize: 1 })')
    expect(SCREEN).toContain('listMemoryEntries({})')
    expect(SCREEN).toContain('getBalance()')
    expect(SCREEN).toContain("'KnowledgeBaseList'")
  })

  it('路由已注册', () => {
    expect(NAV).toContain('Assets: undefined')
    expect(NAV).toContain('name="Assets" component={AssetsScreen}')
  })
})

describe('MyAppsScreen 原生我的应用', () => {
  const SCREEN = read('src/screens/MyAppsScreen.tsx')

  it('接 /api/gen-apps 列表并进原生 GenAppView', () => {
    expect(SCREEN).toContain('/api/gen-apps?page=')
    expect(SCREEN).toContain("navigate('GenAppView'")
    expect(SCREEN).not.toContain("navigate('WebView'")
    expect(SCREEN).not.toContain('WEB_BASE_URL')
  })

  it('路由已注册', () => {
    expect(NAV).toContain('MyApps: undefined')
    expect(NAV).toContain('name="MyApps" component={MyAppsScreen}')
  })
})

describe('AppSquareScreen 原生应用广场', () => {
  const SCREEN = read('src/screens/AppSquareScreen.tsx')

  it('接 /api/app-square 并在原生屏打开公开应用', () => {
    expect(SCREEN).toContain('/api/app-square?')
    expect(SCREEN).toContain("navigate('GenAppView'")
    expect(SCREEN).not.toContain("navigate('WebView'")
  })

  it('路由已注册', () => {
    expect(NAV).toContain('AppSquare: undefined')
    expect(NAV).toContain('name="AppSquare" component={AppSquareScreen}')
  })
})

describe('GenAppViewScreen 生成式应用原生浏览', () => {
  const SCREEN = read('src/screens/GenAppViewScreen.tsx')
  const BLOCKS = read('src/screens/GenAppBlocks.tsx')

  it('私有与公开两入口同源取数，不用 WebView', () => {
    expect(SCREEN).toContain('/api/public/gen-apps/')
    expect(SCREEN).toContain('/api/gen-apps/')
    expect(SCREEN).toContain('<GenAppBlocks')
    expect(SCREEN).not.toContain("navigate('WebView'")
    expect(SCREEN).not.toContain('WEB_BASE_URL')
  })

  it('区块渲染器覆盖首页常用类型', () => {
    expect(BLOCKS).toContain("case 'hero':")
    expect(BLOCKS).toContain("case 'text':")
    expect(BLOCKS).toContain("case 'image':")
    expect(BLOCKS).toContain("case 'card_grid':")
    expect(BLOCKS).toContain("case 'stat':")
  })

  it('路由已注册且参数齐备', () => {
    // 参数类型可能被 prettier 折成多行，按字段断言而不钉整行字面量
    for (const field of [
      'appId?: string',
      'code?: string',
      'title?: string',
      'pagePath?: string',
    ]) {
      expect(NAV).toContain(field)
    }
    expect(NAV).toContain('GenAppView:')
    expect(NAV).toContain('GenAppData:')
    for (const field of ['collectionKey: string', 'collectionName?: string']) {
      expect(NAV).toContain(field)
    }
    expect(NAV).toContain('GenAppSettings: { appId: string; title?: string }')
    expect(NAV).toContain('name="GenAppView" component={GenAppViewScreen}')
    expect(NAV).toContain('name="GenAppData" component={GenAppDataScreen}')
    expect(NAV).toContain('name="GenAppSettings" component={GenAppSettingsScreen}')
  })
})

describe('CapabilityMarketScreen 原生能力市场', () => {
  const SCREEN = read('src/screens/CapabilityMarketScreen.tsx')

  it('同源取 MCP 能力并原生启停', () => {
    expect(SCREEN).toContain(
      'getCapabilities({ page: 1, page_size: 100, category: cat, q: search })',
    )
    expect(SCREEN).toContain('enableCapability(cap.id)')
    expect(SCREEN).toContain('disableCapability(cap.id)')
  })

  it('路由已注册', () => {
    expect(NAV).toContain('CapabilityMarket: undefined')
    expect(NAV).toContain('name="CapabilityMarket" component={CapabilityMarketScreen}')
  })
})

describe('RecruitmentDetailScreen 原生招聘详情', () => {
  const SCREEN = read('src/screens/RecruitmentDetailScreen.tsx')

  it('同源取 /api/recruitment 并渲染要求与权益', () => {
    expect(SCREEN).toContain("fetchApi<RecruitmentPlan>('/api/recruitment')")
    expect(SCREEN).toContain('plan.requirements.map')
    expect(SCREEN).toContain('plan.benefits.map')
  })

  it('路由已注册', () => {
    expect(NAV).toContain('RecruitmentDetail: { id: string; title?: string }')
    expect(NAV).toContain('name="RecruitmentDetail" component={RecruitmentDetailScreen}')
  })
})

describe('GenAppDataScreen / GenAppSettingsScreen 数据与设置', () => {
  const DATA = read('src/screens/GenAppDataScreen.tsx')
  const SETTINGS = read('src/screens/GenAppSettingsScreen.tsx')

  it('数据页同源取记录并按权限审核', () => {
    expect(DATA).toContain('/records?')
    expect(DATA).toContain('collection: params.collectionKey')
    expect(DATA).toContain("status: 'approved'")
    expect(DATA).toContain("method: 'PATCH'")
  })

  it('设置页列出数据表并逐表进原生数据页', () => {
    expect(SETTINGS).toContain('/collections`')
    // 2026-12-14:页头收进 PageShell 后这段调用的缩进变了,判据不该锁空白排版,
    // 只锁"设置页确实能进原生数据页"这条接线。
    expect(SETTINGS).toMatch(/navigate\(\s*'GenAppData'/)
  })
})
describe('CapabilityAppViewScreen 原生能力应用详情', () => {
  const SCREEN = read('src/screens/CapabilityAppViewScreen.tsx')

  it('同源取能力应用并原生渲染区块', () => {
    expect(SCREEN).toContain('getCapabilityApp(appId)')
    expect(SCREEN).toContain('block.kind')
    expect(SCREEN).not.toContain("navigate('WebView'")
    expect(SCREEN).not.toContain('WEB_BASE_URL')
  })

  it('我的应用与路由均已接原生入口', () => {
    const MYAPPS = read('src/screens/MyAppsScreen.tsx')
    expect(MYAPPS).toContain('listCapabilityApps()')
    expect(MYAPPS).toContain("navigate('CapabilityAppView'")
    expect(NAV).toContain('CapabilityAppView: { appId: string; title?: string }')
    expect(NAV).toContain('name="CapabilityAppView" component={CapabilityAppViewScreen}')
  })
})

describe('ForbiddenScreen 原生 403 状态页', () => {
  const SCREEN = read('src/screens/ForbiddenScreen.tsx')

  it('原生渲染无权限状态并可回首页', () => {
    expect(SCREEN).toContain('没有访问权限')
    expect(SCREEN).toContain("routes: [{ name: 'Main' }]")
    expect(SCREEN).not.toContain('WEB_BASE_URL')
  })

  it('路由已注册', () => {
    expect(NAV).toContain('Forbidden: undefined')
    expect(NAV).toContain('name="Forbidden" component={ForbiddenScreen}')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

describe('FeatureCenterScreen 原生功能中心', () => {
  const SCREEN = read('src/screens/FeatureCenterScreen.tsx')
  const LIST = read('src/screens/FeatureCenterListScreen.tsx')

  it('主屏同取 stats，五个入口逐项进原生列表', () => {
    expect(SCREEN).toContain('/api/feature-center/stats')
    expect(SCREEN).toContain("navigation.navigate('FeatureCenterList'")
    expect(SCREEN).not.toContain('WEB_BASE_URL')
  })

  it('列表屏按分区同取端点，不用 WebView', () => {
    expect(LIST).toContain('/api/feature-center/${section}')
    expect(LIST).not.toContain("navigate('WebView'")
    expect(NAV).toContain('FeatureCenter: undefined')
    expect(NAV).toContain('FeatureCenterList: { section: string; title?: string }')
  })
})

describe('提现记录原生屏', () => {
  const SCREEN = read('src/screens/WithdrawalRecordsScreen.tsx')

  it('同取提现汇总与列表接口，不以 WebView 承载', () => {
    expect(SCREEN).toContain('/api/finance/withdrawal/summary')
    expect(SCREEN).toContain('/api/finance/withdrawal/list')
    expect(SCREEN).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('WithdrawalRecords: { title?: string }')
  })
})

describe('聊天参数原生屏', () => {
  const SCREEN = read('src/screens/ChatSettingsScreen.tsx')

  it('同取聊天设置 GET/PUT，保存后返回', () => {
    expect(SCREEN).toContain("fetchApi<ChatSettings>('/api/chat/settings')")
    expect(SCREEN).toContain("method: 'PUT'")
    expect(SCREEN).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('ChatSettings: undefined')
  })
})

describe('我的考试报名原生屏', () => {
  const SCREEN = read('src/screens/ExamSignUpScreen.tsx')

  it('复用考试报名客户端函数，支持提交与取消', () => {
    expect(SCREEN).toContain('getMySignUps(')
    expect(SCREEN).toContain('submitSignUp(')
    expect(SCREEN).toContain('cancelSignUp(')
    expect(SCREEN).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('ExamSignUp: undefined')
  })
})

describe('视频任务原生屏', () => {
  const SCREEN = read('src/screens/VideoTasksScreen.tsx')

  it('同取即梦视频任务接口并解析结果链接', () => {
    expect(SCREEN).toContain('/api/ai/jimeng4/video/tasks?page=')
    expect(SCREEN).toContain('extractVideoUrl')
    expect(SCREEN).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('VideoTasks: undefined')
  })
})

describe('知识图谱原生屏', () => {
  const SCREEN = read('src/screens/KnowledgeGraphScreen.tsx')

  it('同取知识图谱读取/构建/清空接口', () => {
    expect(SCREEN).toContain('/api/ai/knowledge-graph/data')
    expect(SCREEN).toContain('/api/ai/knowledge-graph/build')
    expect(SCREEN).toContain("method: 'DELETE'")
    expect(SCREEN).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('KnowledgeGraph: undefined')
  })
})
describe('新建 Subagent 派单原生屏', () => {
  const SCREEN = read('src/screens/SubagentDispatchCreateScreen.tsx')

  it('同取派单接口，成功进原生详情', () => {
    expect(SCREEN).toContain('/api/subagents/dispatch')
    expect(SCREEN).toContain("navigation.replace('SubagentDispatchDetail'")
    expect(SCREEN).toContain('concurrent_limit')
    expect(SCREEN).toContain('cyclic_dependency')
    expect(SCREEN).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('SubagentDispatchCreate: undefined')
    expect(NAV).toContain('name="SubagentDispatchCreate"')
    expect(NAV).toContain('component={SubagentDispatchCreateScreen}')
  })
})
describe('AI 出稿原生屏', () => {
  const SCREEN = read('src/screens/PublishAiDraftScreen.tsx')

  it('同取发布账号与 prepare-draft，产物只落草稿', () => {
    expect(SCREEN).toContain('/api/publish/accounts/me')
    expect(SCREEN).toContain('/api/publish/prepare-draft')
    expect(SCREEN).toContain('min_chars')
    expect(SCREEN).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('PublishAiDraft: undefined')
  })
})

describe('学习专题原生屏', () => {
  const SCREEN = read('src/screens/LearnTopicsScreen.tsx')

  it('同取课程专题与付费专题两段，不与社区话题混用', () => {
    expect(SCREEN).toContain('/api/topics')
    expect(SCREEN).toContain('/api/learn/topics')
    expect(SCREEN).not.toContain("navigate('TopicDetail'")
    expect(SCREEN).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('LearnTopics: undefined')
  })
})
describe('教务作业管理原生屏', () => {
  const SCREEN = read('src/screens/EduHomeworkManagementScreen.tsx')

  it('复用学期/班级/统计/清单四接口，按班级筛选', () => {
    expect(SCREEN).toContain('eduTermList')
    expect(SCREEN).toContain('eduClassList')
    expect(SCREEN).toContain('eduHomeworkSubmissionStats')
    expect(SCREEN).toContain('eduHomeworkSubmissionList')
    expect(SCREEN).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('EduHomeworkManagement: undefined')
  })
})
describe('授权与使用范围原生屏', () => {
  const SCREEN = read('src/screens/VipLicenseScreen.tsx')

  it('静态条款与 Web /vip/license 同文，不内嵌 Web', () => {
    expect(SCREEN).toContain('免费版：个人学习与非商业使用')
    expect(SCREEN).toContain('付费订阅：订阅期内可商用')
    expect(SCREEN).toContain('任何版本都禁止')
    expect(SCREEN).not.toContain('WEB_BASE_URL')
    expect(SCREEN).not.toContain("navigate('WebView'")
    expect(NAV).toContain('VipLicense: undefined')
    expect(NAV).toContain('name="VipLicense"')
    expect(NAV).toContain('component={VipLicenseScreen}')
  })
})
describe('挣钱中心原生屏', () => {
  const SCREEN = read('src/screens/EarningsHubScreen.tsx')

  it('同取四个收益端点，不内嵌 Web', () => {
    expect(SCREEN).toContain('/api/earnings/overview')
    expect(SCREEN).toContain('/api/earnings/byok-trend?days=30')
    expect(SCREEN).toContain('/api/earnings/referral')
    expect(SCREEN).toContain('/api/earnings/funnel')
    expect(SCREEN).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('EarningsHub: undefined')
    expect(NAV).toContain('component={EarningsHubScreen}')
  })
})

describe('食堂采购记账原生屏', () => {
  const SCREEN = read('src/screens/EduCanteenProcurementScreen.tsx')

  it('四 Tab 同取 canteen 接口，拍照走原生 ImagePicker', () => {
    expect(SCREEN).toContain('/api/edu-canteen/procurement/ai-analyze')
    expect(SCREEN).toContain('/api/edu-canteen/procurement?')
    expect(SCREEN).toContain('/api/edu-canteen/supplier')
    expect(SCREEN).toContain('/api/edu-canteen/statistics?scope=confirmed')
    expect(SCREEN).toContain("from 'expo-image-picker'")
    expect(SCREEN).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('EduCanteenProcurement: undefined')
    expect(NAV).toContain('component={EduCanteenProcurementScreen}')
  })
})

describe('飞书历史数据原生屏', () => {
  const SCREEN = read('src/screens/EduHistoryScreen.tsx')

  it('六视图同取 history 接口，待复核可原生处理', () => {
    expect(SCREEN).toContain('eduHistoryOverview')
    expect(SCREEN).toContain('eduHistoryStudents')
    expect(SCREEN).toContain('eduHistoryPayments')
    expect(SCREEN).toContain('eduHistoryAttendance')
    expect(SCREEN).toContain('eduHistoryMeals')
    expect(SCREEN).toContain('eduHistoryResolveIssue')
    expect(SCREEN).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('EduHistory: undefined')
    expect(NAV).toContain('component={EduHistoryScreen}')
  })
})

describe('A2A 协作原生屏', () => {
  const SCREEN = read('src/screens/A2AConsoleScreen.tsx')

  it('三 Tab 同取 api 透传端点，不内嵌 Web', () => {
    expect(SCREEN).toContain('/api/a2a/agents')
    expect(SCREEN).toContain('/api/a2a/agents/register')
    expect(SCREEN).toContain('/api/a2a/tasks')
    expect(SCREEN).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('A2AConsole: undefined')
    expect(NAV).toContain('component={A2AConsoleScreen}')
  })
})

describe('AI 人设原生屏', () => {
  const SCREEN = read('src/screens/AiPersonasScreen.tsx')

  it('列表与详情同取 personas 端点，不内嵌 Web', () => {
    expect(SCREEN).toContain('/api/personas')
    expect(SCREEN).toContain('/api/personas/${encodeURIComponent')
    expect(SCREEN).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('AiPersonas: undefined')
    expect(NAV).toContain('component={AiPersonasScreen}')
  })
})

describe('AI 编排监控原生屏', () => {
  const SCREEN = read('src/screens/AiOrchestrationScreen.tsx')

  it('状态与事件同取 orchestration 端点，不内嵌 Web', () => {
    expect(SCREEN).toContain('/api/orchestration/dashboard')
    expect(SCREEN).toContain('/api/orchestration/events?limit=20')
    expect(SCREEN).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('AiOrchestration: undefined')
    expect(NAV).toContain('component={AiOrchestrationScreen}')
  })
})

describe('企业应用凭据原生屏', () => {
  const SCREEN = read('src/screens/TenantAppsScreen.tsx')

  it('读写租户应用端点，密钥只回掩码', () => {
    expect(SCREEN).toContain('/api/tenant-platform-apps/')
    expect(SCREEN).toContain('/api/tenant-platform-apps/import-env')
    expect(SCREEN).toContain('X-Tenant-Id')
    expect(SCREEN).toContain('appSecretMasked')
    expect(SCREEN).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('TenantApps: undefined')
    expect(NAV).toContain('component={TenantAppsScreen}')
  })
})

describe('看板 / 画布 / 能力矩阵原生屏', () => {
  it('Agent 看板走同源 REST 并支持状态流转', () => {
    const s = read('src/screens/AgentKanbanScreen.tsx')
    expect(s).toContain('/api/agents/kanban/tasks')
    expect(s).toContain('/transition')
    expect(s).toContain("'in_progress'")
    expect(s).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('AgentKanban: undefined')
    expect(NAV).toContain('name="AgentKanban" component={AgentKanbanScreen}')
  })

  it('画布运行提交 DAG 到 /api/agent-canvas/run 并跳任务进度', () => {
    const s = read('src/screens/AgentCanvasScreen.tsx')
    expect(s).toContain('/api/agent-canvas/run')
    expect(s).toContain('parseDag')
    expect(s).toContain("navigate('AgentPlanProgress')")
    expect(s).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('AgentCanvas: undefined')
  })

  it('能力总览并入能力市场，REA 能力清单仍读共享派生数据', () => {
    const rea = read('src/screens/ReaCapabilitiesScreen.tsx')
    expect(rea).toContain('CapabilityDocList')
    expect(rea).toContain("from '@ihui/shared'")
    expect(rea).not.toContain('WEB_BASE_URL')

    const market = read('src/screens/CapabilityMarketScreen.tsx')
    expect(market).toContain('CapabilityDocList')
    expect(market).toContain('能力总览')
    expect(market).toContain("from '@ihui/shared'")

    expect(NAV).not.toContain('IhuiCapabilities')
    expect(NAV).toContain('ReaCapabilities: undefined')
    expect(existsSync(join(ROOT, 'src/screens/IhuiCapabilitiesScreen.tsx'))).toBe(false)
    expect(existsSync(join(ROOT, 'src/screens/VipTraderScreen.tsx'))).toBe(false)
  })

  it('共享能力数据与 Web 唯一源不漂移', () => {
    const out = execFileSync(
      process.execPath,
      [
        '--import',
        pathToFileURL(join(ROOT, '../api/node_modules/tsx/dist/loader.mjs')).href,
        join(ROOT, '../../scripts/gen-capability-docs.mjs'),
        '--check',
      ],
      { encoding: 'utf8', timeout: 120_000 },
    )
    expect(out).toContain('[gen-capability-docs] 一致')
  })

  it('API 调试台走用户自带 Key，手机端固定非流式', () => {
    const s = read('src/screens/PlaygroundScreen.tsx')
    expect(s).toContain('/v1/chat/completions')
    expect(s).toContain('Bearer ')
    expect(s).toContain('stream: false')
    expect(s).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('Playground: undefined')
    expect(NAV).toContain('name="Playground" component={PlaygroundScreen}')
  })

  it('云端浏览器六端点与 Web 同源，不内嵌 Web', () => {
    const s = read('src/screens/ComputerUseScreen.tsx')
    for (const ep of [
      '/api/computer-use/open',
      '/api/computer-use/snapshot',
      '/api/computer-use/screenshot',
    ])
      expect(s).toContain(ep)
    for (const ep of [
      '/api/computer-use/extract-text',
      '/api/computer-use/click',
      '/api/computer-use/close',
    ])
      expect(s).toContain(ep)
    expect(s).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('ComputerUse: undefined')
    expect(NAV).toContain('name="ComputerUse" component={ComputerUseScreen}')
  })
})

describe('运营后台与开发者控制台原生化（侧栏可点豁免清零批）', () => {
  it('管理控制台五段同源端点，HR 三页共用一屏按段切换', () => {
    const s = read('src/screens/AdminConsoleScreen.tsx')
    for (const ep of ['/api/admin/stats/detailed', '/api/admin/users', '/api/hr-daily'])
      expect(s).toContain(ep)
    for (const ep of ['/api/hr-import', '/api/hr-attendance/employees']) expect(s).toContain(ep)
    expect(s).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('AdminConsole: { section?: AdminSection; route?: string } | undefined')
    expect(NAV).toContain('name="AdminConsole" component={AdminConsoleScreen}')
  })

  it('后台深页按 web 路由承载：ADMIN_PAGES 表驱动同一屏取数，桌面工作台单列', () => {
    const s = read('src/screens/AdminConsoleScreen.tsx')
    expect(s).toContain("from './admin-pages.generated'")
    expect(s).toContain("active === 'page'")
    expect(s).toContain('ADMIN_PAGES[pageKey]')
    expect(s).toContain('pageDef.endpoint')
    // App 内必须有可达入口：目录段列出全部后台页并点选切段
    expect(s).toContain("{ key: 'directory', label: '全部页面' }")
    expect(s).toContain('Object.entries(ADMIN_PAGES)')
    expect(s).toContain('ADMIN_DESKTOP_ONLY.length')
    // 通用承载段不猜后端 query 契约：关键词只在本地过滤已取回的列表
    expect(s).toContain('关键词只在本地过滤已取回的列表')
    const gen = read('src/screens/admin-pages.generated.ts')
    // 表里必须真有读端点，且都是 GET 形态的后台路径
    expect(gen).toContain('export const ADMIN_PAGES: Record<string, AdminPageDef> = {')
    expect((gen.match(/endpoint: '\/api\//g) ?? []).length).toBeGreaterThan(150)
    expect(gen).toContain('ADMIN_DESKTOP_ONLY')
    // 不允许把写端点当读端点承载
    expect(gen).not.toContain("endpoint: '/api/admin/about-us/upsert'")
  })

  it('开发者控制台六段同源端点，webhooks 走三法、relay 走密钥+用量', () => {
    const s = read('src/screens/DeveloperConsoleScreen.tsx')
    for (const ep of [
      '/api/developer/logs',
      '/api/developer/billing',
      '/api/developer/webhooks/subscriptions',
      '/api/developer/relay/keys',
      '/api/developer/relay/usage?groupBy=model',
    ])
      expect(s).toContain(ep)
    expect(s).toContain("method: 'DELETE'")
    expect(s).toContain("method: 'POST'")
    expect(s).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('DeveloperConsole: { section?: DeveloperSection } | undefined')
    expect(NAV).toContain('name="DeveloperConsole" component={DeveloperConsoleScreen}')
  })

  it('生态市场枢纽四个入口跳原生屏，不内嵌 Web', () => {
    const s = read('src/screens/EcosystemHubScreen.tsx')
    expect(s).toContain('/api/ai-skills')
    expect(s).toContain('/api/mcp-servers')
    expect(s).toContain('/api/connectors')
    expect(s).toContain('/api/agents')
    expect(s).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('EcosystemHub: undefined')
    expect(NAV).toContain('name="EcosystemHub" component={EcosystemHubScreen}')
  })

  it('锻造台 metrics/runs/详情三端点与 Web 同源', () => {
    const s = read('src/screens/ForgeScreen.tsx')
    expect(s).toContain('/api/forge/metrics')
    expect(s).toContain('/api/forge/runs')
    expect(s).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('Forge: undefined')
    expect(NAV).toContain('name="Forge" component={ForgeScreen}')
  })

  it('设计稿转码 POST /api/figma/import 且面板与 Web 一致', () => {
    const s = read('src/screens/FigmaImportScreen.tsx')
    expect(s).toContain('/api/figma/import')
    expect(s).toContain('fileKey')
    expect(s).toContain('nodeId')
    expect(s).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('FigmaImport: undefined')
    expect(NAV).toContain('name="FigmaImport" component={FigmaImportScreen}')
  })

  it('OAuth 平台页是静态说明 + 授权入口，不内嵌 Web', () => {
    const s = read('src/screens/OauthPlatformScreen.tsx')
    expect(s).toContain('SecurityCenter')
    expect(s).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('OauthPlatform: undefined')
    expect(NAV).toContain('name="OauthPlatform" component={OauthPlatformScreen}')
  })

  it('API 侧 /forge/* 与 /figma/* 透传到 ai-service', () => {
    const proxy = read('../api/src/routes/ai-tools-proxy.ts')
    expect(proxy).toContain("'/forge/*'")
    expect(proxy).toContain("'/figma/*'")
  })

  it('开发者控制台指南/账号两段覆盖 17 个 developer 子页', () => {
    const s = read('src/screens/DeveloperConsoleScreen.tsx')
    expect(s).toContain("'guides'")
    expect(s).toContain("'account'")
    expect(s).toContain('沙箱环境')
    expect(s).toContain('DeveloperLimits')
    expect(s).toContain('VipEnterprise')
    expect(s).toContain('ChevronRight')
  })

  it('文档中心目录与 web 20 个 docs 路由对应，正文走 /api/docs', () => {
    const s = read('src/screens/DocsScreen.tsx')
    expect(s).toContain('/api/docs')
    expect(s).toContain('manual/knowledge-base')
    expect(s).toContain('self-host')
    expect(s).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('Docs: { slug?: string; blogSlug?: string } | undefined')
    expect(NAV).toContain('name="Docs" component={DocsScreen}')
    expect(s).toContain('@ihui/shared/data/blog')
    expect(s).toContain('setOpenBlog')
  })
})

describe('AI 工具族原生屏（MCP / 时间线 / 步进回看 / 评测）', () => {
  it('MCP 项目管理读写同源端点，不内嵌 Web', () => {
    const s = read('src/screens/McpProjectsScreen.tsx')
    expect(s).toContain('/api/ai/mcp/servers')
    expect(s).toContain('/tools`')
    expect(s).toContain('/api/ai/mcp/prompts')
    expect(s).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('McpProjects: undefined')
  })

  it('活动时间线走 /api/timeline 并渲染五类事件', () => {
    const s = read('src/screens/AgentTimelineScreen.tsx')
    expect(s).toContain('/api/timeline?session_id=')
    expect(s).toContain("compaction: '上下文压缩'")
    expect(s).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('AgentTimeline: undefined')
  })

  it('模型评测列数据集与运行结果', () => {
    const s = read('src/screens/ModelsEvalScreen.tsx')
    expect(s).toContain('/api/v1/ai/eval/datasets')
    expect(s).toContain('/api/v1/ai/eval/runs')
    expect(s).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('ModelsEval: undefined')
  })
})

describe('实时语音通话原生屏', () => {
  const SCREEN = read('src/screens/EduAiVoiceScreen.tsx')

  it('走原生 WebRTC，与 Web 共用同一套信令端点', () => {
    expect(SCREEN).toContain("from 'react-native-webrtc'")
    expect(SCREEN).toContain('/api/webrtc-voice/session')
    expect(SCREEN).toContain('/api/webrtc-voice/offer')
    expect(SCREEN).toContain('/api/webrtc-voice/ice-candidate')
    expect(SCREEN).toContain('/api/webrtc-voice/end')
    expect(SCREEN).not.toContain('WEB_BASE_URL')
    expect(NAV).toContain('EduAiVoice: undefined')
    expect(NAV).toContain('name="EduAiVoice" component={EduAiVoiceScreen}')
  })
})

describe('PDF 工具台三入口与 Web 三路由对齐（convert 待实现,不给假 Tab）', () => {
  const SHARED = readFileSync(
    join(ROOT, '../../packages/app/src/features/tools/pdf/PdfToolsHubScreen.tsx'),
    'utf8',
  )
  const HOST = read('src/screens/PdfToolsHubScreen.tsx')

  it('共享屏 TAB_ORDER 与 web /tools/pdf/{merge,split,watermark} 逐一对齐', () => {
    expect(SHARED).toContain("export type PdfToolTab = 'merge' | 'split' | 'watermark'")
    expect(SHARED).toContain(
      "const TAB_ORDER: readonly PdfToolTab[] = ['merge', 'split', 'watermark']",
    )
  })

  it('convert 转换未落地 ⇒ App 侧不放假 Tab、不冒充成功', () => {
    // 后端只有 GET /api/tools/pdf/convert 元数据、转换实现未落地;web 侧由
    // /tools/pdf/convert 说明页如实承载「开发中」,App 侧不给点进去必然空态的入口
    // (2026-12-14 20:22 已下线占位页入口引用)。真实现落地时,本测试与台账 evidence 同批改。
    expect(SHARED).not.toContain("'convert'")
    expect(HOST).not.toContain("'convert'")
  })
})

describe('移动端运营看板原生承载', () => {
  const SCREEN = read('src/screens/AdminConsoleScreen.tsx')

  it('mobile 段吃 /api/admin/mobile-stats 七个字段', () => {
    expect(SCREEN).toContain("| 'mobile'")
    expect(SCREEN).toContain("{ key: 'mobile', label: '移动端' }")
    expect(SCREEN).toContain("if (key === 'mobile') return '/api/admin/mobile-stats'")
    expect(SCREEN).toContain('mobileStats?.dau')
    expect(SCREEN).toContain('mobileStats?.crashRate')
    expect(SCREEN).toContain('mobileStats?.dauTrend')
    expect(SCREEN).toContain('mobileStats?.deviceDistribution')
    expect(SCREEN).toContain('mobileStats?.topPages')
  })

  it('聚合对象不走列表口径，也不显示空列表卡', () => {
    expect(SCREEN).toContain("fetchApi<MobileStats>('/api/admin/mobile-stats')")
    expect(SCREEN).toContain(
      ") : active === 'mobile' || active === 'approval' || extraPage ? null : (",
    )
  })
})

describe('产品对比原生承载（web /compare 与 /compare/ihui-vs-* 35 条路由）', () => {
  const SHARED = readFileSync(
    join(ROOT, '../../packages/app/src/features/compare/CompareScreen.tsx'),
    'utf8',
  )
  const GROUPS = readFileSync(
    join(ROOT, '../../packages/shared/src/data/compare-content/groups.ts'),
    'utf8',
  )
  const HOST = read('src/screens/CompareScreen.tsx')
  const NAV = read('src/navigation/RootNavigator.tsx')
  const HUB = read('src/navigation/domain-hub.ts')

  it('共享屏与 web 同源取数：数据只从 @ihui/shared/data/compare-content 引', () => {
    expect(SHARED).toContain("from '@ihui/shared/data/compare-content'")
    expect(SHARED).toContain('COMPETITORS')
    expect(SHARED).toContain('COMPARE_GROUPS')
    expect(SHARED).toContain('countIhuiCovered')
    // 不允许在共享屏里写死任何竞品维度表（那是第二份真相源）
    expect(SHARED).not.toMatch(/const\s+(ROWS|COMPARE_ROWS|COMPETITOR_ROWS)\s*=/)
  })

  it('分组常量六组齐全，与 web 索引页逐字一致', () => {
    for (const group of [
      'AI 应用平台',
      'AI 编排框架',
      '自动化工具',
      'AI 编程助手',
      '国内大模型平台',
      '企业级',
    ]) {
      expect(GROUPS).toContain(`group: '${group}'`)
    }
    expect(GROUPS).toContain("'dify'")
    expect(GROUPS).toContain("'cursor'")
    expect(GROUPS).toContain("'qwen-platform'")
  })

  it('目录模式可点进详情、详情模式按维度并列两端取值', () => {
    expect(SHARED).toContain("t('comparePage.intro')")
    expect(SHARED).toContain('onPress={() => onPick(id)}')
    expect(SHARED).toContain('title={`IHUI AI vs ${config.name}`}')
    expect(SHARED).toContain('row.dimension')
    expect(SHARED).toContain('valueText(row.ihui, t)')
    expect(SHARED).toContain('valueText(row.competitor, t)')
    expect(SHARED).toContain('config.verdict')
  })

  it('路由与入口齐备：RootNavigator 注册 + 域 hub 可点，宿主传 competitor 参数', () => {
    expect(NAV).toContain('Compare: { competitor?: string } | undefined')
    expect(NAV).toContain('<RootStack.Screen name="Compare" component={CompareScreen} />')
    expect(HUB).toContain("labelKey: 'comparePage.title'")
    expect(HUB).toContain("target: { type: 'route', name: 'Compare' }")
    expect(HOST).toContain('competitor={params?.competitor}')
    expect(HOST).toContain('onBack={() => navigation.goBack()}')
  })
})

describe('AI 用例原生承载（web /use-cases 索引 + 4 个用例子页）', () => {
  const SHARED = readFileSync(
    join(ROOT, '../../packages/app/src/features/use-cases/UseCaseScreen.tsx'),
    'utf8',
  )
  const CATALOG = readFileSync(
    join(ROOT, '../../packages/shared/src/data/use-cases/catalog.ts'),
    'utf8',
  )
  const WEB = readFileSync(
    join(ROOT, '../../apps/web/app/(main)/use-cases/UseCaseContent.tsx'),
    'utf8',
  )
  const HOST = read('src/screens/UseCaseScreen.tsx')
  const NAV = read('src/navigation/RootNavigator.tsx')
  const HUB = read('src/navigation/domain-hub.ts')

  it('数据与 web 同源：用例表只在 @ihui/shared 一份，两端都从它取', () => {
    expect(CATALOG).toContain('export const USE_CASES')
    expect(CATALOG).toContain('iconName')
    // 共享层不许引图标库：图标名由两端各自映射
    expect(CATALOG).not.toContain("from 'lucide")
    expect(WEB).toContain("from '@ihui/shared/data/use-cases'")
    expect(WEB).not.toContain('const USE_CASES')
    expect(SHARED).toContain("from '@ihui/shared/data/use-cases'")
  })

  it('四条用例齐全，痛点/方案/步骤/收益/指标全字段在册', () => {
    for (const id of [
      'customer-support',
      'knowledge-base',
      'code-assistant',
      'content-generation',
    ]) {
      expect(CATALOG).toContain("id: '" + id + "'")
    }
    for (const field of ['problems', 'solutionPoints', 'howItWorks', 'benefits', 'metrics']) {
      expect(CATALOG).toContain(field + ':')
    }
  })

  it('详情逐段渲染：痛点、方案、实施步骤、核心收益、指标', () => {
    expect(SHARED).toContain('useCase.problems.map')
    expect(SHARED).toContain('useCase.solutionPoints.map')
    expect(SHARED).toContain('useCase.howItWorks.map')
    expect(SHARED).toContain('useCase.benefits.map')
    expect(SHARED).toContain('useCase.metrics.map')
    expect(SHARED).toContain('onPress={() => onPick(item.id)}')
  })

  it('路由与入口齐备：RootNavigator 注册 + 域 hub 可点，宿主传 useCaseId 参数', () => {
    expect(NAV).toContain('UseCase:')
    expect(NAV).toContain('useCaseId?:')
    expect(NAV).toContain('<RootStack.Screen name="UseCase" component={UseCaseScreen} />')
    expect(HUB).toContain("labelKey: 'useCase.title'")
    expect(HUB).toContain("target: { type: 'route', name: 'UseCase' }")
    expect(HOST).toContain('useCaseId={params?.useCaseId}')
    expect(HOST).toContain('onBack={() => navigation.goBack()}')
  })

  it('用例全表 15 条一处登记：目录 / 标准 / 扩展三类都指回共享数据', () => {
    const INDEX = readFileSync(
      join(ROOT, '../../packages/shared/src/data/use-cases/index-cases.ts'),
      'utf8',
    )
    const SIMPLE = readFileSync(
      join(ROOT, '../../packages/shared/src/data/use-cases/simple-cases.ts'),
      'utf8',
    )
    const RICH = readFileSync(
      join(ROOT, '../../packages/shared/src/data/use-cases/rich-cases.ts'),
      'utf8',
    )
    expect(INDEX).toContain("export type UseCaseKind = 'rich' | 'simple' | 'extended'")
    expect(INDEX).toContain('export const USE_CASE_INDEX')
    const ids = [
      'customer-support',
      'knowledge-base',
      'code-assistant',
      'content-generation',
      'data-analysis',
      'hr-recruiting',
      'it-ops',
      'market-analysis',
      'product-analysis',
      'sales',
      'ai-design',
      'ai-marketing',
      'ai-edu',
      'ai-research',
      'ai-translation',
    ]
    for (const id of ids) {
      expect(INDEX).toContain("id: '" + id + "'")
    }
    expect(INDEX.match(/kind: 'rich'/g)).toHaveLength(4)
    expect(INDEX.match(/kind: 'simple'/g)).toHaveLength(6)
    expect(INDEX.match(/kind: 'extended'/g)).toHaveLength(5)
    expect(SIMPLE).toContain('export const SIMPLE_USE_CASES')
    expect(RICH).toContain('export const RICH_USE_CASES')
    for (const id of ['ai-design', 'ai-marketing', 'ai-edu', 'ai-research', 'ai-translation']) {
      expect(RICH).toContain("'" + id + "': {")
    }
  })

  it('扩展用例详情按字段存在与否条件渲染（缺痛点/案例的页面也不留空壳）', () => {
    expect(SHARED).toContain('function ExtendedCaseDetail')
    expect(SHARED).toContain('config.problems?.length ?')
    expect(SHARED).toContain('config.capabilities?.length ?')
    expect(SHARED).toContain('config.cases?.length ?')
    expect(SHARED).toContain('config.toolchain?.length ?')
    expect(SHARED).toContain('config.contacts ?? []')
  })

  it('web 15 个用例子页的数据都出自 shared（富用例经 UseCaseContent，其余直取）', () => {
    const richPages = ['customer-support', 'knowledge-base', 'code-assistant', 'content-generation']
    for (const id of richPages) {
      const src = readFileSync(
        join(ROOT, `../../apps/web/app/(main)/use-cases/${id}/page.tsx`),
        'utf8',
      )
      expect(src).toContain('useCaseId="' + id + '"')
    }
    expect(WEB).toContain("from '@ihui/shared/data/use-cases'")
    const sharedPages = [
      'data-analysis',
      'hr-recruiting',
      'it-ops',
      'market-analysis',
      'product-analysis',
      'sales',
      'ai-design',
      'ai-marketing',
      'ai-edu',
      'ai-research',
      'ai-translation',
    ]
    for (const id of sharedPages) {
      const src = readFileSync(
        join(ROOT, `../../apps/web/app/(main)/use-cases/${id}/page.tsx`),
        'utf8',
      )
      expect(src).toContain("from '@ihui/shared/data/use-cases'")
    }
  })
})

describe('我的公司原生承载（web /company/capabilities + /company/departments/[dept]）', () => {
  const SHARED_DATA = readFileSync(
    join(ROOT, '../../packages/shared/src/data/company/departments.ts'),
    'utf8',
  )
  const CAPABILITIES = readFileSync(
    join(ROOT, '../../packages/app/src/features/company/CompanyCapabilitiesScreen.tsx'),
    'utf8',
  )
  const DEPARTMENT = readFileSync(
    join(ROOT, '../../packages/app/src/features/company/CompanyDepartmentScreen.tsx'),
    'utf8',
  )
  const ICONS = readFileSync(
    join(ROOT, '../../packages/app/src/features/company/company-icons.ts'),
    'utf8',
  )
  const WEB_DATA = readFileSync(
    join(ROOT, '../../apps/web/src/data/company/departments.ts'),
    'utf8',
  )
  const HOST_CAPS = read('src/screens/CompanyCapabilitiesScreen.tsx')
  const HOST_DEPT = read('src/screens/CompanyDepartmentScreen.tsx')
  const MAIN = read('src/screens/CompanyMainScreen.tsx')
  const NAV = read('src/navigation/RootNavigator.tsx')

  it('部门能力数据 2026-12-14 下沉到 @ihui/shared，web 只剩图标薄壳', () => {
    expect(SHARED_DATA).toContain('export const COMPANY_PLAN_DEPARTMENTS')
    expect(SHARED_DATA).toContain('iconName')
    // 共享层不许引任何一端的图标库
    expect(SHARED_DATA).not.toContain("from 'lucide")
    expect(SHARED_DATA).not.toContain('@/')
    expect(WEB_DATA).toContain("from '@ihui/shared/data/company'")
    // web 不再自带一份能力文本（只做 iconName → lucide 映射）
    expect(WEB_DATA).not.toContain('经营总览')
  })

  it('十个部门齐全，能力与页面结构都在数据侧（不依赖任何一端）', () => {
    for (const id of [
      'gm',
      'edu',
      'content',
      'marketing',
      'sales',
      'finance',
      'hr',
      'tech',
      'ops',
      'cs',
    ]) {
      expect(SHARED_DATA).toContain("id: '" + id + "'")
    }
    for (const field of ['codename', 'lead', 'iconName', 'sections', 'capabilities']) {
      expect(SHARED_DATA).toContain(field + ':')
    }
    // 每端图标映射表键集与 shared 的 iconName 全等（缺一个就两端不同图）
    for (const icon of [
      'Building2',
      'Code2',
      'GraduationCap',
      'LifeBuoy',
      'Megaphone',
      'Newspaper',
      'Radio',
      'ShoppingBag',
      'UsersRound',
      'Wallet',
    ]) {
      expect(ICONS).toContain(icon)
      expect(WEB_DATA).toContain(icon)
    }
  })

  it('两屏都从共享数据取数，且页面出口交给端（不内嵌 web 页）', () => {
    for (const src of [CAPABILITIES, DEPARTMENT]) {
      expect(src).toContain("from '@ihui/shared/data/company'")
      expect(src).toContain('onOpenHref')
    }
    expect(CAPABILITIES).toContain('COMPANY_PLAN_DEPARTMENTS')
    expect(CAPABILITIES).toContain('onOpenDepartment')
    expect(DEPARTMENT).toContain('companyPlanDepartment')
    expect(DEPARTMENT).toContain('onOpenCapabilities')
    // 共享屏不许自己拼站点地址、也不许引 WebView
    for (const src of [CAPABILITIES, DEPARTMENT]) {
      expect(src).not.toContain('WebView')
      expect(src).not.toContain('WEB_BASE_URL')
    }
  })

  it('路由与入口齐备：RootNavigator 注册两屏，宿主注入 theme/t/web 出口', () => {
    expect(NAV).toContain('CompanyCapabilities:')
    expect(NAV).toContain('CompanyDepartment:')
    expect(NAV).toContain(
      '<RootStack.Screen name="CompanyCapabilities" component={CompanyCapabilitiesScreen} />',
    )
    expect(NAV).toContain(
      '<RootStack.Screen name="CompanyDepartment" component={CompanyDepartmentScreen} />',
    )
    expect(HOST_CAPS).toContain('onOpenDepartment')
    expect(HOST_CAPS).toContain('companyNativeTargetOf')
    expect(HOST_CAPS).not.toContain('openWebWithSso')
    expect(HOST_DEPT).toContain('navigation.setParams({ deptId: next })')
    expect(HOST_DEPT).toContain('companyNativeTargetOf')
    expect(HOST_DEPT).not.toContain('openWebWithSso')
  })

  it('公司一级入口的部门卡跳原生详情，不再整站丢给浏览器', () => {
    expect(MAIN).toContain("navigation.navigate('CompanyDepartment', { deptId: department.id })")
    expect(MAIN).toContain("navigation.navigate('CompanyCapabilities')")
    expect(MAIN).not.toContain('在浏览器打开')
    expect(MAIN).not.toContain('openWebWithSso')
    expect(MAIN).not.toContain('WEB_BASE_URL')
    // 能力库页面 chip 不再自称「在浏览器打开」
    const zh = JSON.parse(
      readFileSync(join(ROOT, '../../packages/i18n/messages/mobile-rn/zh-CN.json'), 'utf8'),
    ) as { company: Record<string, string> }
    expect(zh.company.openInBrowser).toBe('打开页面')
    expect(zh.company.footnote).not.toContain('浏览器')
    expect(zh.company.departmentFootnote).not.toContain('浏览器')
  })
})

describe('官网营销四页原生承载（web /products /services /sponsor /resources/affiliates）', () => {
  const SHARED_CATALOGS = readFileSync(
    join(ROOT, '../../packages/shared/src/data/marketing/catalogs.ts'),
    'utf8',
  )
  const SCREENS = {
    products: readFileSync(
      join(ROOT, '../../packages/app/src/features/marketing/ProductsScreen.tsx'),
      'utf8',
    ),
    services: readFileSync(
      join(ROOT, '../../packages/app/src/features/marketing/ServicesScreen.tsx'),
      'utf8',
    ),
    sponsor: readFileSync(
      join(ROOT, '../../packages/app/src/features/marketing/SponsorScreen.tsx'),
      'utf8',
    ),
    affiliates: readFileSync(
      join(ROOT, '../../packages/app/src/features/marketing/AffiliatesScreen.tsx'),
      'utf8',
    ),
  }
  const ICONS = readFileSync(
    join(ROOT, '../../packages/app/src/features/marketing/marketing-icons.ts'),
    'utf8',
  )
  const HOSTS = {
    products: read('src/screens/ProductsScreen.tsx'),
    services: read('src/screens/ServicesScreen.tsx'),
    sponsor: read('src/screens/SponsorScreen.tsx'),
    affiliates: read('src/screens/AffiliatesScreen.tsx'),
  }
  const ABOUT_HOST = read('src/screens/AboutScreen.tsx')
  const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']
  const webMessages = LOCALES.map((loc) =>
    JSON.parse(readFileSync(join(ROOT, '../../packages/i18n/messages/web', `${loc}.json`), 'utf8')),
  )
  const sharedMessages = LOCALES.map((loc) =>
    JSON.parse(
      readFileSync(join(ROOT, '../../packages/i18n/messages/shared', `${loc}.json`), 'utf8'),
    ),
  )

  it('结构数据下沉 @ihui/shared/data/marketing，且不引任何端内图标库', () => {
    expect(SHARED_CATALOGS).toContain('export const MARKETING_PRODUCTS')
    expect(SHARED_CATALOGS).toContain('export const MARKETING_SERVICE_CARDS')
    expect(SHARED_CATALOGS).toContain('export const MARKETING_SERVICE_PROOF')
    expect(SHARED_CATALOGS).toContain('export const MARKETING_SPONSOR_REASONS')
    expect(SHARED_CATALOGS).toContain('export const MARKETING_SPONSOR_TIERS')
    expect(SHARED_CATALOGS).toContain('export const MARKETING_AFFILIATES')
    expect(SHARED_CATALOGS).toContain('export function marketingMailto')
    // 共享数据层不许引图标组件（图标由各端按 iconName 映射）
    expect(SHARED_CATALOGS).not.toContain("from 'lucide")
    expect(SHARED_CATALOGS).not.toContain("from '@/")
    // PayPal 收款账号必须原样保留（不能"顺手统一邮箱"）
    expect(SHARED_CATALOGS).toContain('ok502319984@gmail.com')
  })

  it('四个营销命名空间已从 web 词包整体下移到 shared 词包（五语言同一份）', () => {
    for (const ns of ['products', 'services', 'sponsor', 'affiliates']) {
      for (const web of webMessages) expect(web[ns]).toBeUndefined()
      for (const shared of sharedMessages) expect(shared[ns]).toBeDefined()
    }
    // 抽查每端都有真实文案，不是空壳对象
    expect(sharedMessages[0].products.heroTitle).toBeTruthy()
    expect(sharedMessages[2].services.hero.title).toBeTruthy()
    expect(sharedMessages[1].sponsor.tiersTitle).toBeTruthy()
    expect(sharedMessages[4].affiliates.signup).toBeTruthy()
  })

  it('四屏都从共享数据取数、文案走词包，且不内嵌 web 页', () => {
    for (const [name, src] of Object.entries(SCREENS)) {
      expect(src, name).toContain("from '@ihui/shared/data/marketing'")
      expect(src, name).not.toContain('WebView')
      expect(src, name).not.toContain('WEB_BASE_URL')
      expect(src, name).not.toContain("from 'lucide-react'") // 必须是 -native 版本
      // 文案不许硬编码中文：每屏都应含对应命名空间取词
      expect(src, name).toContain(`t('${name === 'affiliates' ? 'affiliates' : name}.`)
    }
    expect(SCREENS.products).toContain('MARKETING_PRODUCTS')
    expect(SCREENS.services).toContain('MARKETING_SERVICE_CARDS')
    expect(SCREENS.sponsor).toContain('MARKETING_SPONSOR_TIERS')
    expect(SCREENS.affiliates).toContain('MARKETING_AFFILIATES')
  })

  it('图标映射键集覆盖 shared 的全部图标名', () => {
    for (const icon of [
      'FileText',
      'Package',
      'BookOpen',
      'Code2',
      'GraduationCap',
      'Wrench',
      'Server',
      'Phone',
      'Heart',
      'Sparkles',
      'Users',
      'Rocket',
      'Code',
      'Medal',
      'Gem',
      'Trophy',
      'Bot',
      'Brain',
      'Cloud',
      'Database',
      'Boxes',
      'Activity',
      'MousePointerClick',
    ]) {
      expect(ICONS, icon).toContain(icon)
      expect(SHARED_CATALOGS, icon).toContain(`'${icon}'`)
    }
  })

  it('路由与入口齐备：RootNavigator 注册四屏，关于页给四入口', () => {
    for (const route of ['Products', 'Services', 'Sponsor', 'Affiliates']) {
      expect(NAV).toContain(`${route}: undefined`)
      expect(NAV).toContain(`<RootStack.Screen name="${route}" component={${route}Screen} />`)
    }
    for (const [name, src] of Object.entries(HOSTS)) {
      if (name !== 'services') expect(src, name).toContain('openWebWithSso')
      else expect(src, name).not.toContain('openWebWithSso')
      expect(src, name).toContain('colorScheme={resolvedTheme}')
    }
    // 关于页把四个原生屏接入 marketingEntries（App 用户不先跳浏览器）
    expect(ABOUT_HOST).toContain('marketingEntries')
    for (const route of ['Products', 'Services', 'Sponsor', 'Affiliates']) {
      expect(ABOUT_HOST).toContain(`onNavigate('${route}')`)
    }
  })

  it('web 四页改为与 RN 同源取数（不再各写一份卡片常量）', () => {
    const webPages = {
      products: readFileSync(
        join(ROOT, '../../apps/web/app/(main)/products/ProductsContent.tsx'),
        'utf8',
      ),
      services: readFileSync(
        join(ROOT, '../../apps/web/app/(main)/services/ServicesContent.tsx'),
        'utf8',
      ),
      sponsor: readFileSync(
        join(ROOT, '../../apps/web/app/(main)/sponsor/SponsorContent.tsx'),
        'utf8',
      ),
      affiliates: readFileSync(
        join(ROOT, '../../apps/web/app/(main)/resources/affiliates/AffiliatesContent.tsx'),
        'utf8',
      ),
    }
    for (const [name, src] of Object.entries(webPages)) {
      expect(src, name).toContain("from '@ihui/shared/data/marketing'")
      expect(src, name).toContain('marketingIcon(')
    }
    // 原先写死在 web 组件里的地址常量不许回潮
    expect(webPages.sponsor).not.toContain("'https://ko-fi.com/ihuiai'")
    expect(webPages.affiliates).not.toContain("'https://openai.com/'")
    expect(webPages.products).not.toContain('mailto:lizong@aizhs.top?subject=')
  })
})

describe('增长/生态四页原生屏（第 14 批）', () => {
  const HOSTS = {
    freeAi: read('src/screens/FreeAiScreen.tsx'),
    newsletter: read('src/screens/NewsletterScreen.tsx'),
    expertPacks: read('src/screens/ExpertPacksScreen.tsx'),
    expertPackDetail: read('src/screens/ExpertPackDetailScreen.tsx'),
  }

  it('五屏路由全部注册', () => {
    for (const route of ['FreeAi', 'Newsletter', 'ExpertPacks']) {
      expect(NAV, route).toContain(`${route}: undefined`)
    }
    expect(NAV).toContain('ExpertPackDetail: { slug: string }')
  })

  it('端壳都渲染共享屏且回退原生跳转（非 WebView）', () => {
    for (const [name, src] of Object.entries(HOSTS)) {
      expect(src, name).toContain('@ihui/rn-app')
      expect(src, name).not.toContain('<WebView')
    }
    // 市场入口只走原生路由，空串才回落外链
    expect(HOSTS.expertPacks).toContain("case 'AiSkill'")
    expect(HOSTS.expertPacks).toContain("case 'McpStore'")
    expect(HOSTS.expertPacks).not.toContain('openWebWithSso')
    expect(HOSTS.expertPacks).toContain('company.pageNotAvailable')
  })

  it('生态计数走原生接口 hook（五端点三态）', () => {
    const hook = read('src/hooks/useEcosystemCounts.ts')
    for (const fn of [
      'listAiSkills',
      'getMcpStore',
      'getCapabilities',
      'getConnectors',
      'fetchMarketSkills',
    ]) {
      expect(hook, fn).toContain(fn)
    }
    expect(hook).toContain("'ready'")
    expect(hook).toContain("'failed'")
  })

  it('共享数据下沉后 web 侧不再各写一份', () => {
    const web = {
      freeAi: readFileSync(
        join(ROOT, '../../apps/web/app/(main)/free-ai/FreeAiContent.tsx'),
        'utf8',
      ),
      newsletter: readFileSync(
        join(ROOT, '../../apps/web/app/(main)/newsletter/NewsletterContent.tsx'),
        'utf8',
      ),
      packs: readFileSync(
        join(ROOT, '../../apps/web/src/components/ecosystem/expert-packs.ts'),
        'utf8',
      ),
    }
    expect(web.freeAi).toContain("from '@ihui/shared/data/free-ai'")
    expect(web.newsletter).toContain("from '@ihui/shared/data/growth'")
    expect(web.packs).toContain("from '@ihui/shared/data/ecosystem'")
    // 地址常量不许在 web 组件里回潮
    expect(web.freeAi).not.toContain("'https://ollama.com'")
    expect(web.packs).not.toContain("'content-creator'")
  })

  it('关于页把这五屏接进原生入口', () => {
    const ABOUT = read('src/screens/AboutScreen.tsx')
    for (const route of ['FreeAi', 'Newsletter', 'ExpertPacks']) {
      expect(ABOUT, route).toContain(`onNavigate('${route}')`)
    }
  })
})

describe('下载中心原生屏（第 15 批）', () => {
  const HOST = read('src/screens/DownloadHubScreen.tsx')
  const SHARED = readFileSync(
    join(ROOT, '../../packages/app/src/features/download/DownloadHubScreen.tsx'),
    'utf8',
  )
  const CATALOG = readFileSync(
    join(ROOT, '../../packages/shared/src/data/download/index.ts'),
    'utf8',
  )

  it('路由已注册且端壳读 web 运行期出口（不内嵌网页）', () => {
    expect(NAV).toContain('DownloadHub: undefined')
    expect(NAV).toContain('name="DownloadHub" component={DownloadHubScreen}')
    expect(HOST).toContain('/downloads.json')
    expect(HOST).toContain('openExternal')
    expect(HOST).not.toContain('<WebView')
    // 失败态要给重试，不能把取不到数画成"没有可下载"
    expect(HOST).toContain("setState('failed')")
    expect(SHARED).toContain("t('downloadHub.loadFailed')")
    expect(SHARED).toContain("t('downloadHub.retry')")
  })

  it('共享端清单与 web DOWNLOADS 键集一致（同一件事只有一份键表）', () => {
    const WEB_LIST = readFileSync(join(ROOT, '../../apps/web/src/lib/downloads.tsx'), 'utf8')
    const webKeys = [...WEB_LIST.matchAll(/platform:\s*'([a-z-]+)'/g)].map((m) => m[1])
    const sharedKeys = [...CATALOG.matchAll(/key:\s*'([a-z-]+)',/g)].map((m) => m[1])
    expect(new Set(sharedKeys)).toEqual(new Set(webKeys))
    expect(sharedKeys.length).toBe(8)
  })

  it('下载文案已从 web 词包下沉 shared 词包（五语言同源）', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const web = JSON.parse(
        readFileSync(join(ROOT, `../../packages/i18n/messages/web/${lang}.json`), 'utf8'),
      )
      const shared = JSON.parse(
        readFileSync(join(ROOT, `../../packages/i18n/messages/shared/${lang}.json`), 'utf8'),
      )
      const webDownloadKeys = Object.keys(web.nav ?? {}).filter((k) => /^download/i.test(k))
      expect(webDownloadKeys.length, lang).toBe(0)
      expect(shared.nav?.downloadTitle, lang).toBeTruthy()
      expect(shared.nav?.downloadDesktopSysReq, lang).toBeTruthy()
      expect(shared.downloadHub?.loadFailed, lang).toBeTruthy()
    }
  })

  it('关于页有下载中心入口', () => {
    expect(read('src/screens/AboutScreen.tsx')).toContain("onNavigate('DownloadHub')")
  })
})

describe('OpenClaw 网关原生屏（第 16 批）', () => {
  const HOST = read('src/screens/OpenClawScreen.tsx')
  const SHARED = readFileSync(
    join(ROOT, '../../packages/app/src/features/models/OpenClawScreen.tsx'),
    'utf8',
  )
  const STRUCT = readFileSync(join(ROOT, '../../packages/shared/src/data/models/index.ts'), 'utf8')
  const WEB_PAGE = readFileSync(
    join(ROOT, '../../apps/web/app/(main)/models/openclaw/page.tsx'),
    'utf8',
  )

  it('路由已注册，端壳只用原生出口（不内嵌网页）', () => {
    expect(NAV).toContain('OpenClaw: undefined')
    expect(NAV).toContain('name="OpenClaw" component={OpenClawScreen}')
    expect(HOST).not.toContain('openWebWithSso')
    expect(HOST).not.toContain('<WebView')
    expect(HOST).toContain("navigation.navigate('Docs'")
    // 一键部署走 App 内原生导航，不把用户丢去网页
    expect(HOST).toContain("navigation.navigate('LlmSettings')")
  })

  it('结构与 web 页逐项同源（6 能力 / 4 步 / 3 条命令）', () => {
    const webFeatures = [...WEB_PAGE.matchAll(/'openclaw\.features\.([a-zA-Z]+)'/g)].map(
      (m) => m[1],
    )
    const sharedFeatures = [...STRUCT.matchAll(/^ {2}'([a-zA-Z]+)',$/gm)].map((m) => m[1])
    expect(new Set(sharedFeatures)).toEqual(new Set(webFeatures))
    expect(sharedFeatures.length).toBe(6)
    expect([...STRUCT.matchAll(/idx: '[0-3]'/g)].length).toBe(4)
    for (const numeral of ['01', '02', '03', '04']) expect(STRUCT).toContain(`'${numeral}'`)
    // 命令示例逐行一致：web 页里的三条命令必须原样出现在共享常量里
    for (const cmd of [
      'curl -fsSL https://openclaw.io/install | sh',
      'openclaw login --token sk-ihui-xxxxx',
      'openclaw deploy --model gpt-4o --region cn-east-1',
    ]) {
      expect(WEB_PAGE).toContain(cmd)
      expect(STRUCT).toContain(cmd)
    }
  })

  it('文案已从 web 词包下沉 shared 词包（五语言同源）', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const web = JSON.parse(
        readFileSync(join(ROOT, `../../packages/i18n/messages/web/${lang}.json`), 'utf8'),
      )
      const shared = JSON.parse(
        readFileSync(join(ROOT, `../../packages/i18n/messages/shared/${lang}.json`), 'utf8'),
      )
      expect(web.models?.openclaw, lang).toBeUndefined()
      expect(shared.models?.openclaw?.title, lang).toBeTruthy()
      expect(shared.models?.openclaw?.hero?.deploy, lang).toBeTruthy()
      expect(Object.keys(shared.models?.openclaw?.steps ?? {}).length, lang).toBe(4)
    }
  })

  it('共享屏取键不指向 web 独有命名空间', () => {
    expect(SHARED).toContain("t('models.openclaw.title')")
    expect(SHARED).toContain("t('models.openclaw.stepsTitle')")
    expect(SHARED).toContain('OPENCLAW_CLI_LINES')
  })

  it('关于页有 OpenClaw 入口', () => {
    expect(read('src/screens/AboutScreen.tsx')).toContain("onNavigate('OpenClaw')")
  })
})

describe('后台深页配置与台账防漂移', () => {
  const LEDGER = readFileSync(join(ROOT, '../../scripts/data/web-rn-screen-map.jsonl'), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l: string) => JSON.parse(l))
    .filter((r: { web: string }) => r.web === 'admin' || r.web.startsWith('admin/'))

  const ledgerKey = (web: string) => (web === 'admin' ? '' : web.slice('admin/'.length))

  it('按路由承载的页与台账 aligned 键集逐条一致', () => {
    const aligned = LEDGER.filter((r: { status: string }) => r.status === 'aligned').map(
      (r: { web: string }) => ledgerKey(r.web),
    )
    expect(new Set(Object.keys(ADMIN_PAGES))).toEqual(new Set(aligned))
  })

  it('桌面专属清单与台账 excluded 键集逐条一致且与承载清单无交集', () => {
    const excluded = LEDGER.filter((r: { status: string }) => r.status === 'excluded').map(
      (r: { web: string }) => ledgerKey(r.web),
    )
    expect(new Set(ADMIN_DESKTOP_ONLY)).toEqual(new Set(excluded))
    for (const key of ADMIN_DESKTOP_ONLY) expect(ADMIN_PAGES[key]).toBeUndefined()
  })

  it('每条承载页要么有只读端点，要么显式标成导航壳', () => {
    for (const [key, def] of Object.entries(ADMIN_PAGES) as [
      string,
      { label: string; endpoint: string; static?: true },
    ][]) {
      expect(def.label.length, key).toBeGreaterThan(0)
      if (def.static) expect(def.endpoint, key).toBe('')
      else expect(def.endpoint.startsWith('/api/'), key).toBe(true)
    }
    const screen = read('src/screens/AdminConsoleScreen.tsx')
    expect(screen).toContain('ADMIN_DESKTOP_ONLY.map')
    expect(screen).toContain('if (def.static) return')
  })
})

describe('资源编辑原生屏（对齐 web /resources/edit）', () => {
  const SHARED = readFileSync(
    join(ROOT, '../../packages/app/src/features/resources/ResourceEditScreen.tsx'),
    'utf8',
  )
  const SHELL = read('src/screens/ResourceEditScreen.tsx')

  it('共享屏走与 web 同一批端点', () => {
    expect(SHARED).toContain("'/api/resources/categories'")
    expect(SHARED).toContain('/api/resources/${encodeURIComponent(id)}')
    expect(SHARED).toContain("'/api/oss/resource/file'")
    expect(SHARED).toContain("'/api/admin/resources'")
    expect(SHARED).toContain('/api/admin/resources/${encodeURIComponent(id)}')
  })

  it('文件选择与上传分离：端壳注入 pickFile，共享屏只负责上传', () => {
    expect(SHELL).toContain('DocumentPicker.getDocumentAsync')
    expect(SHELL).toContain('pickFile={')
    expect(SHARED).not.toMatch(/from 'expo-document-picker'/)
    expect(SHARED).toContain("formData.append('file'")
  })

  it('路由三处齐备（类型 / import / Screen）', () => {
    expect(NAV).toContain('ResourceEdit: { id?: string } | undefined')
    expect(NAV).toContain("import { ResourceEditScreen } from '../screens/ResourceEditScreen'")
    expect(NAV).toContain('name="ResourceEdit" component={ResourceEditScreen}')
  })

  it('资源类型 8 档与 web helpers 逐项同值', () => {
    const web = readFileSync(
      join(ROOT, '../../apps/web/app/(main)/resources/edit/helpers.ts'),
      'utf8',
    )
    const pairs = [...web.matchAll(/\{ value: '([a-z]+)', label: '([^']+)' \}/g)].map((m) => [
      m[1],
      m[2],
    ])
    expect(pairs.length).toBe(8)
    for (const [value, label] of pairs)
      expect(SHARED).toContain(`{ value: '${value}', label: '${label}' }`)
  })

  it('资源中心两个入口齐备，过时的「不实现」注释已删除', () => {
    const list = read('src/screens/ResourcesScreen.tsx')
    expect(list).toContain("navigate('ResourceEdit', {})")
    expect(list).toContain("navigate('ResourceEdit', { id: resource.id })")
    expect(list).not.toContain('不实现 /resources/edit')
  })
})

describe('生成式 UI 审计公开验签原生屏（对齐 web /gen-ui-audit-verify）', () => {
  const SHARED = readFileSync(
    join(ROOT, '../../packages/app/src/features/gen-ui-audit/GenUiAuditVerifyScreen.tsx'),
    'utf8',
  )
  const SHELL = read('src/screens/GenUiAuditVerifyScreen.tsx')

  it('走 web 同一端点与同一请求体', () => {
    expect(SHARED).toContain("'/api/gen-ui/spec-events/public/verify'")
    expect(SHARED).toContain('JSON.stringify({ package: parsed })')
  })

  it('16 个原因码解释与 web REASON_TEXT 逐条同值', () => {
    const web = readFileSync(
      join(ROOT, '../../apps/web/app/gen-ui-audit-verify/client.tsx'),
      'utf8',
    )
    const pairs = [...web.matchAll(/^\s{2}(\w+): '([^']+)',$/gm)].map((m) => [m[1], m[2]])
    expect(pairs.length).toBe(16)
    for (const [code, text] of pairs) expect(SHARED).toContain(`${code}: '${text}'`)
  })

  it('端壳负责选文件与读文本，共享包不碰平台 API', () => {
    expect(SHELL).toContain('DocumentPicker.getDocumentAsync')
    expect(SHELL).toContain('new File(asset.uri).text()')
    expect(SHARED).not.toMatch(/from 'expo-file-system'/)
    expect(SHARED).not.toMatch(/from 'expo-document-picker'/)
  })

  it('路由三处齐备', () => {
    expect(NAV).toContain('GenUiAuditVerify: undefined')
    expect(NAV).toContain(
      "import { GenUiAuditVerifyScreen } from '../screens/GenUiAuditVerifyScreen'",
    )
    expect(NAV).toContain('name="GenUiAuditVerify" component={GenUiAuditVerifyScreen}')
  })

  it('关于页官网栏目有入口', () => {
    expect(read('src/screens/AboutScreen.tsx')).toContain("onNavigate('GenUiAuditVerify')")
  })
})

describe('站点承载说明原生屏（逐条说明哪些网页不在 App 承载）', () => {
  const SHARED = readFileSync(
    join(ROOT, '../../packages/app/src/features/site-coverage/SiteCoverageScreen.tsx'),
    'utf8',
  )
  const DATA = readFileSync(
    join(ROOT, '../../packages/shared/src/data/site-coverage/index.ts'),
    'utf8',
  )
  const LEDGER = readFileSync(join(ROOT, '../../scripts/data/web-rn-screen-map.jsonl'), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))

  const ledgerExcluded = LEDGER.filter((r) => r.status === 'excluded')

  it('清单与台账 excluded 行逐条一致（双向无差）', () => {
    const mirrored = [...DATA.matchAll(/web: '([^']+)',\s*\n\s*kind: '([a-z-]+)'/g)].map((m) => ({
      web: m[1],
      kind: m[2],
    }))
    expect(mirrored.length).toBe(ledgerExcluded.length)
    expect(new Set(mirrored.map((m) => m.web))).toEqual(new Set(ledgerExcluded.map((r) => r.web)))
    for (const row of ledgerExcluded) expect(row.reason.length).toBeGreaterThanOrEqual(12)
  })

  it('台账读数与清单 summary 一致', () => {
    expect(ledgerExcluded.length).toBe(20)
    expect(LEDGER.filter((r) => r.status === 'aligned').length).toBe(820)
    expect(DATA).toContain('total: 840')
    expect(DATA).toContain('native: 820')
    expect(DATA).toContain('desktop: 20')
  })

  it('剩余六类归类都在，admin-guard 已随后台全原生清零', () => {
    const kinds = [...DATA.matchAll(/kind: '([a-z-]+)'/g)].map((m) => m[1])
    for (const kind of [
      'canvas-editor',
      'desktop-console',
      'desktop-float',
      'desktop-remote',
      'oauth-redirect',
      'seo-shell',
    ]) {
      expect(kinds).toContain(kind)
    }
    expect(kinds).not.toContain('admin-guard')
    expect(SHARED).toContain("if (web === '(root)') return '/'")
    expect(SHARED).toContain("if (web.startsWith('admin/')) return `/${web}`")
  })

  it('共享屏零平台 API，端壳不再把路径交系统浏览器', () => {
    expect(SHARED).not.toMatch(/from 'expo-/)
    expect(SHARED).not.toContain('openExternal')
    expect(SHARED).not.toContain('onOpenWeb')
    const wrapper = read('src/screens/SiteCoverageScreen.tsx')
    expect(wrapper).not.toContain('openWebWithSso')
    expect(wrapper).not.toContain('WEB_BASE_URL')
  })

  it('路由三处齐备、关于页有入口、五语言词条齐备', () => {
    expect(NAV).toContain('SiteCoverage: undefined')
    expect(NAV).toContain("import { SiteCoverageScreen } from '../screens/SiteCoverageScreen'")
    expect(NAV).toContain('name="SiteCoverage" component={SiteCoverageScreen}')
    expect(read('src/screens/AboutScreen.tsx')).toContain("onNavigate('SiteCoverage')")
    const keysOf = (lang: string) => {
      const dict = JSON.parse(
        readFileSync(join(ROOT, `../../packages/i18n/messages/mobile-rn/${lang}.json`), 'utf8'),
      )
      const node = dict.siteCoverage
      return [
        ...Object.keys(node).filter((k) => k !== 'kind' && k !== 'why'),
        ...Object.keys(node.kind).map((k) => `kind.${k}`),
        ...Object.keys(node.why).map((k) => `why.${k}`),
      ].sort()
    }
    const base = keysOf('zh-CN')
    expect(base.length).toBe(22)
    for (const lang of ['zh-TW', 'en', 'ja', 'ko']) expect(keysOf(lang)).toEqual(base)
  })
})

describe('考勤台残余缺口清零（导出 CSV + 轮换扫码密钥）', () => {
  const SCREEN = read('src/screens/EduAttendanceScreen.tsx')

  it('导出走 web 同一端点与同一参数集', () => {
    expect(SCREEN).toContain('eduAttendanceExport')
    expect(SCREEN).toContain("format: 'csv'")
    expect(SCREEN).toContain('startDate: day')
    expect(SCREEN).toContain('File(Paths.cache, name)')
    // 2026-12-14 收编：分享统一走 ui-native 的 shareContent，不再直取 RN Share
    expect(SCREEN).toContain('shareContent')
  })

  it('规则只读投影 + 轮换密钥（二次确认后才发）', () => {
    expect(SCREEN).toContain('eduAttendanceRule<')
    expect(SCREEN).toContain('eduAttendanceRuleRotateQrSecret')
    expect(SCREEN).toContain("t('eduAttendance.rotateConfirm')")
    expect(SCREEN).toContain("t('eduAttendance.ruleEditHint')")
  })

  it('台账考勤行已无残余缺口', () => {
    const row = readFileSync(join(ROOT, '../../scripts/data/web-rn-screen-map.jsonl'), 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l))
      .find((r) => r.web === 'edu/edu-management/attendance')
    expect(row).toBeTruthy()
    expect(row.residualGap).toBeUndefined()
    expect(row.status).toBe('aligned')
  })
})

describe('后台「桌面专属」两处名单同源（后台目录 vs 站点承载说明）', () => {
  it('ADMIN_DESKTOP_ONLY 与台账 admin excluded 键集逐条一致', () => {
    const ledgerAdmin = readFileSync(
      join(ROOT, '../../scripts/data/web-rn-screen-map.jsonl'),
      'utf8',
    )
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l))
      .filter((r) => r.status === 'excluded' && String(r.web).startsWith('admin/'))
      .map((r) => String(r.web).slice('admin/'.length))
    expect(ledgerAdmin.length).toBe(ADMIN_DESKTOP_ONLY.length)
    expect(new Set(ledgerAdmin)).toEqual(new Set(ADMIN_DESKTOP_ONLY))
  })
})

// ---------------------------------------------------------------------------
// 第 23 批：全部功能目录 + 「屏在但点不到」收口
// ---------------------------------------------------------------------------

const CATALOG_SRC = readFileSync(
  join(ROOT, '../../packages/shared/src/data/function-catalog/index.ts'),
  'utf8',
)
/** 目录里列出的路由（可直接进入的功能屏）；prettier 会把长对象拆行，故不锚行首 `{` */
const CATALOG_ROUTES = Array.from(CATALOG_SRC.matchAll(/route: '(\w+)'/g)).map((m) => m[1] ?? '')
/** 从源码里取某个常量数组的字面量元素 */
function literalsOf(declName: string): string[] {
  const block = CATALOG_SRC.match(
    new RegExp(`const ${declName}[\\s\\S]*?=\\s*\\[([\\s\\S]*?)\\]`),
  )?.[1]
  return Array.from((block ?? '').matchAll(/'(\w+)'/g)).map((m) => m[1] ?? '')
}
/** 参数型：入口由父屏/深链给 */
const DEEPLINK_ONLY = literalsOf('FUNCTION_CATALOG_DEEPLINK_ONLY')
/** 非菜单型：错误页与首次引导 */
const NON_MENU = literalsOf('FUNCTION_CATALOG_NON_MENU')

/** 读 src 下全部源码，排除「每条路由必出现」的生成/注册文件 */
function collectSourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue
      collectSourceFiles(path, out)
      continue
    }
    if (!/\.(ts|tsx)$/.test(entry.name)) continue
    if (/\.(test|spec)\.tsx?$/.test(entry.name)) continue
    const rel = path.replace(/\\/g, '/').split('/apps/mobile-rn/')[1] ?? path
    if (
      rel === 'src/navigation/RootNavigator.tsx' ||
      rel === 'src/constants/ui-routes.generated.ts' ||
      rel === 'src/navigation/linking.screens.generated.ts'
    ) {
      continue
    }
    out.push(readFileSync(path, 'utf8'))
  }
  return out
}

/** 屏被「真的指向过」的口径：导航调用或 route:/name:/key: 字面量 */
function referencedRoutes(sources: string[]): Set<string> {
  const hit = new Set<string>()
  for (const text of sources) {
    for (const m of text.matchAll(
      /(?:navigate|onNavigate|push|replace|navigateTo)\s*(?:<[^>]*>)?\(\s*'(\w+)'/g,
    )) {
      hit.add(m[1] ?? '')
    }
    for (const m of text.matchAll(/(?:route|name|key)\s*:\s*'(\w{3,})'/g)) {
      hit.add(m[1] ?? '')
    }
  }
  return hit
}

describe('全部功能目录（第 23 批）', () => {
  const ROUTES_SRC = read('src/constants/ui-routes.generated.ts')
  const ALL_ROUTES = Array.from(ROUTES_SRC.matchAll(/\{ name: '(\w+)'/g)).map((m) => m[1] ?? '')
  const SOURCES = collectSourceFiles(join(ROOT, 'src'))
  const REACHED = referencedRoutes(SOURCES)
  const DEAD = ALL_ROUTES.filter((route) => !REACHED.has(route))

  it('目录里每条路由都真实注册（防写错名字）', () => {
    expect(CATALOG_ROUTES.length).toBeGreaterThan(30)
    const unknown = CATALOG_ROUTES.filter((route) => !ALL_ROUTES.includes(route))
    expect(unknown).toEqual([])
  })

  it('目录每个 labelKey 五语言都有词条', () => {
    const keys = Array.from(CATALOG_SRC.matchAll(/labelKey: '([\w.]+)'/g)).map((m) => m[1] ?? '')
    expect(keys.length).toBeGreaterThan(30)
    for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const messages = JSON.parse(read(`../../packages/i18n/messages/mobile-rn/${locale}.json`))
      for (const key of keys) {
        const dot = key.indexOf('.')
        const ns = key.slice(0, dot)
        const id = key.slice(dot + 1)
        expect(messages[ns]?.[id], `${locale} 缺 ${key}`).toBeTruthy()
      }
    }
  })

  it('「注册了但点不到」的屏必须落在目录或两类白名单里', () => {
    const allowed = new Set([...CATALOG_ROUTES, ...DEEPLINK_ONLY, ...NON_MENU])
    const uncovered = DEAD.filter((route) => !allowed.has(route))
    expect(uncovered).toEqual([])
  })

  it('白名单不夹带可无参进入的功能屏（防止把活屏藏进深链名单）', () => {
    const requiresParams = new Map(
      Array.from(ROUTES_SRC.matchAll(/\{ name: '(\w+)', tab: \w+, requiresParams: (\w+)/g)).map(
        (m) => [m[1], m[2] === 'true'],
      ),
    )
    const wrong = DEEPLINK_ONLY.filter((route) => requiresParams.get(route) === false)
    expect(wrong).toEqual([])
    expect(CATALOG_ROUTES.some((route) => DEEPLINK_ONLY.includes(route))).toBe(false)
  })

  it('目录屏已注册路由并挂在设置页入口', () => {
    expect(NAV).toContain('FunctionCatalog: undefined')
    expect(NAV).toContain('name="FunctionCatalog"')
    const settings = read('src/screens/SettingsScreen.tsx')
    expect(settings).toContain("key: 'FunctionCatalog'")
    expect(settings).toContain("t('functionCatalog.title')")
  })
})
