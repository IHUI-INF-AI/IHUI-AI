// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 6 个标准用例落地页数据（2026-12-14 从各 `apps/web/app/(main)/use-cases/<id>/page.tsx`
 * 下沉）：web 用 `SimpleUseCasePage` 渲染，App 用同一份数据渲染原生屏。
 * icon 仍以 iconName 表示，两端各自映射图标。
 */

export interface SimpleUseCaseConfig {
  iconName: string
  scenario: string
  ctaScenario?: string
  title: string
  metrics: Array<{ value: string; label: string }>
  capabilities: Array<{ title: string; desc: string }>
  steps: Array<{ step: number; title: string; desc: string }>
}

export const SIMPLE_USE_CASES: Record<string, SimpleUseCaseConfig> = {
  'data-analysis': {
    iconName: 'Database',
    scenario: '数据分析',
    title: 'AI 数据分析 Agent:自然语言取数 + 报表 + 归因',
    metrics: [
      { value: '10×', label: '取数效率' },
      { value: '80%', label: '报表自动化' },
      { value: '90%', label: '异常检测召回率' },
      { value: '30min', label: '上线时间' },
    ],
    capabilities: [
      {
        title: '自然语言取数',
        desc: '业务方用自然语言提问,Agent 生成正确 SQL 并返回结果,取数效率提升 10 倍,告别排期等数据。',
      },
      {
        title: '报表自动生成',
        desc: '上传历史报表模板,Agent 自动生成日/周/月报,定时推送飞书/企微/邮件,80% 报表无需手工。',
      },
      {
        title: '异常检测',
        desc: '基于时序模型自动检测指标异常波动,5 分钟内预警,召回率 90%+,业务问题早发现。',
      },
      {
        title: '归因分析',
        desc: '指标异常时自动归因(维度下钻 + 相关性分析),定位根因维度,归因准确率 85%+,告别拍脑袋。',
      },
      {
        title: '数据治理',
        desc: '扫描数据质量(缺失/重复/不一致),每周输出治理建议,数据资产可信度持续提升。',
      },
      {
        title: '分析复盘',
        desc: '每月生成分析复盘报告,高频问题/取数 TOP10/异常事件一览,数据团队价值可见。',
      },
    ],
    steps: [
      { step: 1, title: '接入数据源', desc: '对接 MySQL/PG/ClickHouse/Hive,自动构建数据字典。' },
      { step: 2, title: '训练 NL2SQL', desc: '上传术语表与历史 SQL,自然语言取数准确率 95%。' },
      { step: 3, title: '配置报表模板', desc: '上传历史模板,日/周/月报自动推送。' },
      { step: 4, title: '设置异常检测', desc: '时序模型自动检测,5 分钟预警,召回 90%。' },
      { step: 5, title: '启用归因分析', desc: '异常时自动归因,定位根因维度,准确率 85%。' },
      { step: 6, title: '输出治理建议', desc: '扫描数据质量,每周输出治理建议。' },
    ],
  },
  'hr-recruiting': {
    iconName: 'Users',
    scenario: 'HR 招聘',
    ctaScenario: 'HR',
    title: 'AI HR 招聘 Agent:简历筛选 + 面试生成 + 入职引导',
    metrics: [
      { value: '80%', label: '简历筛选自动化' },
      { value: '50%', label: '招聘周期缩短' },
      { value: '90%', label: '员工答疑解决率' },
      { value: '30min', label: '上线时间' },
    ],
    capabilities: [
      {
        title: '简历智能筛选',
        desc: 'AI 解析简历并与 JD 匹配,自动给分排序,HR 只看 Top 20%,筛选时间从 3 天缩到 30 分钟。',
      },
      {
        title: '面试问题生成',
        desc: '基于候选人简历动态生成定制化面试题,涵盖技术/行为/文化匹配,避免千人一面。',
      },
      {
        title: '入职引导自动化',
        desc: '新员工入职 Day 1 即获得 AI 助手,回答关于流程/工具/团队的所有问题,onboarding 周期缩短 60%。',
      },
      {
        title: '员工答疑 7×24',
        desc: '上传员工手册/政策文档,Agent 实时回答福利/请假/报销等问题,HR 事务性工单降低 80%。',
      },
      {
        title: '离职预警',
        desc: '基于考勤/绩效/IM 活跃度多维度信号,Agent 提前 30 天预警高离职风险员工,主管主动介入。',
      },
      {
        title: '招聘复盘',
        desc: '自动生成招聘漏斗报告,识别瓶颈环节(简历通过率/offer 接受率),JD 优化建议。',
      },
    ],
    steps: [
      { step: 1, title: '接入招聘系统', desc: '对接 BOSS/拉勾/Moka,导入 JD 库与历史简历。' },
      { step: 2, title: '训练筛选 Agent', desc: 'AI 学习录用/淘汰规则,自动给新简历打分。' },
      { step: 3, title: '配置面试模板', desc: '按岗位配置问题库,动态生成定制化面试题。' },
      { step: 4, title: '集成答疑知识库', desc: '上传员工手册,7×24 回答员工问题。' },
      { step: 5, title: '设置离职预警', desc: '多维信号提前 30 天预警高离职风险。' },
      { step: 6, title: '监控优化', desc: '招聘漏斗报告,识别瓶颈并优化 JD。' },
    ],
  },
  'it-ops': {
    iconName: 'Server',
    scenario: 'IT 运维',
    title: 'AI IT 运维 Agent:故障诊断 + 工单分诊 + 日志分析',
    metrics: [
      { value: '70%', label: '故障自愈率' },
      { value: '80%', label: '工单自动分诊' },
      { value: '60%', label: 'MTTR 降低' },
      { value: '30min', label: '上线时间' },
    ],
    capabilities: [
      {
        title: '故障诊断',
        desc: 'AI 学习历史故障模式,新告警 30 秒内给出根因定位建议与修复方案,MTTR 降低 60%。',
      },
      {
        title: '工单自动分诊',
        desc: '基于故障类型/影响范围/紧急度自动分诊到对应团队,80% 工单无需人工分流,oncall 减负。',
      },
      {
        title: '日志智能分析',
        desc: '对接 ELK/Loki/Splunk,自动关联多服务日志,定位异常 span,日志分析准确率 90%+。',
      },
      {
        title: '变更审核',
        desc: 'PR/变更单提交时,基于历史故障库自动识别高风险变更,阻塞或要求二次 review,防患于未然。',
      },
      {
        title: '容量预测',
        desc: '基于历史资源使用趋势,预测 30/60/90 天容量瓶颈,提前扩容,避免雪崩与服务降级。',
      },
      {
        title: '运维复盘',
        desc: '每周生成运维复盘报告,故障频次/MTTR/根因 TOP10 一览,持续优化稳定性。',
      },
    ],
    steps: [
      { step: 1, title: '接入监控', desc: '对接 Prometheus/Zabbix/Datadog,统一告警 schema。' },
      { step: 2, title: '训练诊断 Agent', desc: '导入历史工单,新故障 30 秒给出定位建议。' },
      { step: 3, title: '配置工单分诊', desc: '基于类型/影响/紧急度自动分诊,80% 自动化。' },
      { step: 4, title: '集成日志分析', desc: '对接 ELK/Loki,多服务日志关联定位异常。' },
      { step: 5, title: '设置变更审核', desc: '高风险变更自动识别,阻塞或要求 review。' },
      { step: 6, title: '启用容量预测', desc: '预测 30/60/90 天瓶颈,提前扩容避免雪崩。' },
    ],
  },
  'market-analysis': {
    iconName: 'BarChart3',
    scenario: '市场分析',
    title: 'AI 市场分析 Agent:竞品监控 + 舆情预警 + 趋势预测',
    metrics: [
      { value: '360°', label: '竞品视角' },
      { value: '5min', label: '舆情预警' },
      { value: '90%', label: '趋势预测准确率' },
      { value: '40%', label: '自然流量提升' },
    ],
    capabilities: [
      {
        title: '360° 竞品监控',
        desc: '监控竞品产品/定价/营销/招聘动态,日报自动推送,新动作 1 小时内预警。',
      },
      {
        title: '实时舆情预警',
        desc: '全网抓取品牌/产品/行业关键词,负面情绪 5 分钟内预警,危机公关抢占黄金窗口。',
      },
      {
        title: '趋势预测',
        desc: '基于历史数据训练模型,提前 90 天预测品类热度走势,准确率 90%+,产能规划不再拍脑袋。',
      },
      {
        title: '受众画像',
        desc: '聚合社媒/搜索/电商数据,AI 自动生成受众画像(兴趣/消费力/决策路径),指导精准投放。',
      },
      {
        title: 'SEO 建议',
        desc: '基于关键词趋势与竞品内容差距,每周输出选题与 SEO 优化建议,自然流量提升 40%。',
      },
      {
        title: '市场复盘',
        desc: '每月自动生成市场复盘报告,品牌声量/份额变化/机会威胁一览,数据驱动决策。',
      },
    ],
    steps: [
      { step: 1, title: '接入数据源', desc: '对接新闻/社媒/竞品官网/搜索引擎,全量采集。' },
      { step: 2, title: '配置竞品监控', desc: '录入竞品清单,日报自动推送产品/定价/营销动态。' },
      { step: 3, title: '设置舆情关键词', desc: '配置品牌/产品关键词,负面 5 分钟预警。' },
      { step: 4, title: '训练趋势模型', desc: '基于历史数据,提前 90 天预测品类热度。' },
      { step: 5, title: '生成受众画像', desc: '聚合多源数据,输出兴趣/消费力/决策路径画像。' },
      { step: 6, title: '输出 SEO 建议', desc: '每周选题与优化建议,自然流量提升 40%。' },
    ],
  },
  'product-analysis': {
    iconName: 'Package',
    scenario: '产品分析',
    title: 'AI 产品分析 Agent:行为分析 + A/B 测试 + 路线图',
    metrics: [
      { value: '5×', label: '决策速度' },
      { value: '80%', label: '反馈聚合自动化' },
      { value: '90%', label: 'A/B 测试显著率' },
      { value: '30min', label: '上线时间' },
    ],
    capabilities: [
      {
        title: '用户行为分析',
        desc: '统一埋点数据 schema,自动发现行为模式,识别异常波动与流失环节,定位高价值用户分群。',
      },
      {
        title: '功能优先级',
        desc: '基于 RICE/KANO 模型给需求池打分排序,产品经理专注高 ROI 项,告别拍脑袋决策。',
      },
      {
        title: 'A/B 测试设计',
        desc: '输入实验假设,Agent 自动设计分组、样本量、指标体系,显著性达 90%+,避免假阳性。',
      },
      {
        title: '路线图建议',
        desc: '基于数据 + 反馈 + 优先级,每月生成下季度路线图建议,数据驱动而非拍脑袋。',
      },
      {
        title: '反馈聚合',
        desc: '聚合 App Store/客服/社媒/问卷反馈,自动分类(BUG/需求/赞美/吐槽),80% 自动归档。',
      },
      {
        title: '产品复盘',
        desc: '每周生成产品复盘报告,功能使用率/留存/满意度一览,迭代节奏数据可见。',
      },
    ],
    steps: [
      { step: 1, title: '接入埋点', desc: '对接 Sensors/Amplitude/Mixpanel,统一 schema。' },
      { step: 2, title: '配置行为分析', desc: '设定漏斗与留存,自动识别异常与流失环节。' },
      { step: 3, title: '设置优先级', desc: 'RICE/KANO 模型给需求池打分排序。' },
      { step: 4, title: '生成 A/B 方案', desc: '自动设计分组、样本量、指标体系。' },
      { step: 5, title: '聚合反馈', desc: '多源反馈自动分类归档,80% 自动化。' },
      { step: 6, title: '输出路线图', desc: '每月生成下季度路线图建议。' },
    ],
  },
  sales: {
    iconName: 'TrendingUp',
    scenario: '销售',
    title: 'AI 销售助手 Agent:线索分级 + 话术教练 + CRM 自动化',
    metrics: [
      { value: '3×', label: '线索转化率' },
      { value: '70%', label: '话术水平提升' },
      { value: '90%', label: '回款预测准确率' },
      { value: '30min', label: '上线时间' },
    ],
    capabilities: [
      {
        title: '线索自动分级',
        desc: '基于 BANT/MEDDIC 模型,AI 给每条线索打分,A/B/C/D 自动路由,销售专注高价值客户。',
      },
      {
        title: '话术实时教练',
        desc: '学习销冠通话模式,实时推送话术建议、异议处理、下一步动作,新人 1 周达到老销售 70% 水平。',
      },
      {
        title: 'CRM 自动化',
        desc: '通话/邮件/IM 自动归档到 CRM,客户画像、跟进记录、商机阶段自动更新,告别手工录入。',
      },
      {
        title: '合同一键生成',
        desc: '基于模板 + 谈判记录,AI 生成合同初稿,法务只需 review 关键条款,合同周期从 7 天缩到 1 天。',
      },
      {
        title: '回款预测',
        desc: '基于历史数据 + 当前商机阶段,预测本月/季度回款金额,准确率 90%+,财务规划不再拍脑袋。',
      },
      {
        title: '销售复盘',
        desc: '每周自动生成团队/个人复盘报告,识别话术短板、转化漏斗瓶颈,数据驱动改进。',
      },
    ],
    steps: [
      {
        step: 1,
        title: '接入 CRM',
        desc: '对接 Salesforce/HubSpot/纷享销客,导入历史线索与成交记录。',
      },
      { step: 2, title: '训练话术', desc: '上传销冠通话录音,AI 学习 Top Sales 话术模式。' },
      { step: 3, title: '配置分级', desc: 'BANT/MEDDIC 模型自动打分,A/B/C/D 自动路由。' },
      { step: 4, title: '集成渠道', desc: '接入电话/企微/钉钉/邮件,实时话术推送。' },
      { step: 5, title: '自动化合同', desc: 'AI 生成合同初稿,自动跟踪回款节点。' },
      { step: 6, title: '监控优化', desc: '每周自动复盘,识别话术短板与漏斗瓶颈。' },
    ],
  },
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
