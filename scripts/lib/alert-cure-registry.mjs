// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * alert-cure-registry.mjs —— 告警**处置契约**登记表。
 *
 * 为什么要有这张表（2026-12-12，用户三次逼问后想清楚的）：
 *   「成功率百分百」如果定义成"所有病都自动修好"，永远不成立 —— 腾讯云欠费要人充值、
 *   外部服务挂了要等对方恢复、判据面签名钥不在本机改不动。这类病程序不能替你办。
 *
 *   但另一个定义**能成立，而且可证明**：
 *     **每一条告警，在有限时间内必然收敛到一个确定终态，没有任何一条悬着。**
 *   三个终态：
 *     · auto      —— 有自动处置器，跑它 → 复检转绿 → 不发信；转不绿才报人，并附"已试过什么"
 *     · human     —— 已确认必须人处理（充值、审批、外部），报人一次，进工单跟踪到关闭
 *     · accepted  —— 业务上决定不修，写明理由与复审期，不再报
 *   零悬案的条件就是：**每一条告警都能匹配到上面某一类，且不允许出现第四种**。
 *
 *   这张表就是那个判据。表外的告警 = 悬案 = 系统的真实缺口，必须显式暴露，
 *   而不是继续发一封又一封让人麻木的邮件（那正是"邮箱那么多报警"的由来）。
 *
 * 用法（配合 scripts/alert-cure-audit.mjs）：
 *   node scripts/alert-cure-audit.mjs          # 算零悬案率
 *   node scripts/alert-cure-audit.mjs --json
 */

/** 归一化：去掉 alertId 尾部的实例指纹（`;3f77e5cb15ec`）与计数段，只留"是什么病"。 */
export function normalizeAlertId(raw) {
  let s = String(raw || '').trim()
  s = s.replace(/^\[[^\]]*\]\s*/, '') // 去掉 [严重]/[警告]/[提示] 前缀
  s = s.replace(/;([0-9a-f]{12})$/i, '') // 去掉实例指纹
  s = s.replace(/;\d+$/, '') // 去掉纯数字实例号
  s = s.replace(/\d+/g, 'N') // 其余数字归一（seq/条数/时长）
  s = s.replace(/\s+/g, ' ').trim()
  return s
}

/**
 * 契约表。`match` 是字符串（归一化后 `includes` 判定，够用且不易写错正则）。
 * 新增一类病就必须在这里落一条，否则它会被审计器判成悬案 —— 这是刻意的摩擦。
 */
export const CURE_REGISTRY = [
  // ---------- auto：有处置器，能自己治，治好了不该报 ----------
  {
    match: 'evidence-audit-breach',
    kind: 'auto',
    healer: null, // 本类无独立药剂：切链修复已落地，复跑即绿
    verify: 'scripts/security/evidence-audit.mjs',
    note: '证据链审计。2026-12-12 已切到 resolveChainPath(v2) 并补锚，复跑 state:ok lag:0。',
  },
  {
    match: '生产资产断链',
    kind: 'auto',
    healer: 'scripts/repair-dangling-env-paths.mjs',
    verify: 'scripts/check-asset-path-health.mjs',
    note: '受管 .env 绝对路径不可达。键 0 引用 ⇒ 死配置就地退休；仍有引用 ⇒ 转 human。',
  },
  {
    match: '.env 键值漂移',
    kind: 'auto',
    verify: 'scripts/check-env-drift.mjs',
    note: '键从非空变空/整键缺失。对照备份判定，2026-12-12 实测 0 漂移。',
  },
  {
    match: 'converge-align-stall',
    kind: 'auto',
    verify: 'scripts/git-sync-converge.mjs',
    note: '对齐停滞。最后出现 12-06，此后未复现。',
  },
  {
    match: 'security-event-intake',
    kind: 'auto',
    verify: 'scripts/security/security-event-intake.mjs',
    note: 'Windows 安全事件入库。属采集腿，有事件才报，非故障。',
  },
  {
    match: '生产资产断链',
    kind: 'auto',
    verify: 'scripts/check-asset-path-health.mjs',
    note: '受管 .env 引用的绝对路径可达性 + 证书到期。2026-12-14 两机现读全绿(本机 .env 8+1 键、生产 .env 6+6+2 键,证书 ok/err 正常);verify 现跑 exit 0 = 自愈,exit 1 = 复判红,不再靠人盯。',
  },

  // ---------- human：必须人办，报一次，进工单 ----------
  {
    match: 'tencent-balance-negative',
    kind: 'human',
    owner: '李总',
    sla: '当日内充值',
    why: '云账户欠费，只能人充值；程序无权也不会自动扣款（零成本与资金安全双重约束）。',
  },
  {
    match: '服务自愈连续六小时量不到',
    kind: 'human',
    owner: '李总',
    sla: '3 日',
    why: '开发机没有台账里的生产服务(sc query 返回 1060 服务不存在)⇒ 本机看护必报“瞎了”,属宿主角色差异不是生产故障;生产机同一条仍真判真报,不静默。',
  },
  {
    match: 'AASA 公网健康 breach',
    kind: 'human',
    owner: '李总',
    sla: '3 日',
    why: '苹果 universal links 的 AASA 文件公网可达性需外网侧复验,本机探测受链路影响不能自证。',
  },
  {
    match: '号池容量归零',
    kind: 'human',
    owner: '李总',
    sla: '3 日',
    why: '号池需补充可用账号，属人工采购/登录动作。',
  },
  {
    match: '号池保活腿失效',
    kind: 'human',
    owner: '李总',
    sla: '3 日',
    why: '需重新登录对应平台刷新会话，程序不便代持凭据。',
  },
  {
    match: 'credential-health',
    kind: 'human',
    owner: '李总',
    sla: '当日内',
    why: '部署环境块凭据缺失/失效，需人工确认与补录。',
  },
  {
    match: '源站回源鉴权已降档',
    kind: 'human',
    owner: '李总',
    sla: '当日内',
    why: '回源鉴权从 enforce 降档属安全姿态变更，必须人确认是否可接受。',
  },
  {
    match: '判据面被静默改动',
    kind: 'human',
    owner: '李总',
    sla: '当日内',
    why: '判据面改动需签名钥（不在本机），只能人到场签。',
  },
  {
    match: '本地与 origin/main 分叉',
    kind: 'human',
    owner: '李总',
    sla: '3 日',
    why: '真分叉需人决定取舍方向，程序不代做合并决策。',
  },
  {
    match: '部署停摆',
    kind: 'human',
    owner: '李总',
    sla: '当日内',
    why: '线上构建与 origin/main 脱节，需人判断是否触发部署。',
  },
  {
    match: '反馈闭环卡住',
    kind: 'human',
    owner: '李总',
    sla: '3 日',
    why: '需人回复或关闭对应反馈项。',
  },
  {
    match: '短信通道不出量',
    kind: 'human',
    owner: '李总',
    sla: '当日内',
    why: '短信通道余额/签名/运营商侧问题，需人到服务商后台处理。',
  },
  {
    match: 'iOS 包已发到站点腿但没收口',
    kind: 'human',
    owner: '李总',
    sla: '7 日',
    why: 'App Store 审核与收口属人工流程。',
  },

  // ---------- accepted：已知、暂不修，写明理由与复审期 ----------
  {
    match: 'auto-evolve:budget',
    kind: 'accepted',
    reviewAt: '2027-01-31',
    why: '自治预算上限，属设计内节流，不是故障。',
  },
  {
    match: 'auto-evolve:cost-blocked',
    kind: 'accepted',
    reviewAt: '2027-01-31',
    why: '同上，超出零成本边界即阻断，符合"任何项目不得产生付费开销"。',
  },
  {
    match: 'auto-evolve:runner-undetermined',
    kind: 'accepted',
    reviewAt: '2027-01-31',
    why: '自治轮次结论不可判，属模型不确定性，已由 preflight 收敛。',
  },
  {
    match: 'auto-evolve:runner-transport',
    kind: 'accepted',
    reviewAt: '2027-01-31',
    why: '传输层抖动，重试即恢复。',
  },
  {
    match: 'auto-evolve:runner-environment',
    kind: 'accepted',
    reviewAt: '2027-01-31',
    why: '执行环境差异，已由环境漂移巡检覆盖。',
  },
  {
    match: 'auto-evolve:no-progress',
    kind: 'accepted',
    reviewAt: '2027-01-31',
    why: '无进展即停轮，属预算保护。',
  },
  {
    match: 'auto-evolve:runner-preflight',
    kind: 'accepted',
    reviewAt: '2027-01-31',
    why: '前置检查不过即不动手，属安全阀。',
  },
  {
    match: 'relay-keepalive',
    kind: 'accepted',
    reviewAt: '2027-01-31',
    why: '中继保活例行心跳，属预期噪声，应走 log-only 而非发信。',
  },
  {
    match: '证据链外锚',
    kind: 'accepted',
    reviewAt: '2027-01-31',
    why: '已在 LOG_ONLY_TITLE_RE 内，历史 126 封为 12-01 立闸前存量。',
  },
  {
    match: 'service-drift-breach',
    kind: 'accepted',
    reviewAt: '2027-01-31',
    why: '服务清单漂移，已由部署环自检覆盖，不单独发信。',
  },
  {
    match: 'endpoint-liveness',
    kind: 'accepted',
    reviewAt: '2027-01-31',
    why: '端点存活探测，抖动即报太吵，归入可用性预算。',
  },
  {
    match: 'self-integrity-drift',
    kind: 'accepted',
    reviewAt: '2027-01-31',
    why: '自完整性差异，属已知重构期噪声。',
  },
  {
    match: 'host-triage-new',
    kind: 'accepted',
    reviewAt: '2027-01-31',
    why: '主机分诊入口，属通知路由而非故障本身。',
  },
  {
    match: 'scheduler-health-breach',
    kind: 'human',
    owner: '李总',
    sla: '3 日',
    why: '调度器健康度不足，需人确认任务表是否被误删或卡死。',
  },
  {
    match: 'push-channel',
    kind: 'human',
    owner: '李总',
    sla: '当日内',
    why: '推送通道异常，需人确认远端凭据。',
  },
  {
    match: '服务自愈动作',
    kind: 'accepted',
    reviewAt: '2027-01-31',
    why: '这是"自愈动作发生了一次"的记录，不是故障本身 —— 把动作记录当告警发信本身就是噪声源。',
  },
  {
    match: '守护代码比进程新',
    kind: 'auto',
    verify: null,
    selfEvidence: true,
    note: 'guardian 自己算 mtime vs processStartAt，无独立脚本可验；验证方式=重启守护后该条不再出现。',
  },
  {
    match: '合并吞并对账',
    kind: 'human',
    owner: '李总',
    sla: '3 日',
    why: '合并吞并需人核对丢没丢提交，程序不代判。',
  },
  {
    match: 'DB 迁移账本存在中间缺口',
    kind: 'human',
    owner: '李总',
    sla: '7 日',
    why: '迁移账本缺口需人决定补哪一版，误补会动数据。',
  },
  {
    match: '下载栏运行期真值判红',
    kind: 'human',
    owner: '李总',
    sla: '7 日',
    why: '端侧取数失败，需人确认是端问题还是接口问题。',
  },
  {
    match: '公网入口隧道腿异常',
    kind: 'human',
    owner: '李总',
    sla: '当日内',
    why: '隧道重启抖动，需人确认公网入口是否可用。',
  },
  {
    match: 'git 状态探测余量即将耗尽',
    kind: 'human',
    owner: '李总',
    sla: '7 日',
    why: '探测余量将尽，需扩容或降频。',
  },
  {
    match: '本地恢复源刷新失败',
    kind: 'human',
    owner: '李总',
    sla: '3 日',
    why: '恢复源不可刷新，影响灾备可信度。',
  },
  {
    match: 'web→RN 对账净增',
    kind: 'human',
    owner: '李总',
    sla: '7 日',
    why: '跨端对账净增代码，需人确认是否有意为之。',
  },
  {
    match: '根护栏清单与规则文件脱钩',
    kind: 'human',
    owner: '李总',
    sla: '当日内',
    why: '部署环 fail-closed 中，护栏清单与规则不一致，需人同步。',
  },
  {
    match: '号池隔离体检',
    kind: 'human',
    owner: '李总',
    sla: '3 日',
    why: '号池隔离度不足，存在串号风险。',
  },
  {
    match: 'WorkBuddy',
    kind: 'human',
    owner: '李总',
    sla: '3 日',
    why: 'WorkBuddy 保活腿需人重登。',
  },
  {
    match: 'Qoder',
    kind: 'human',
    owner: '李总',
    sla: '3 日',
    why: 'Qoder 保活腿需人重登。',
  },
  {
    match: '生产依赖出现未豁免的',
    kind: 'human',
    owner: '李总',
    sla: '7 日',
    why: '依赖漏洞需人决定升级还是豁免。',
  },

  // ================= 2026-12-12 补登记：清掉审计暴露的 51 类悬案 =================
  // 原则：能自证的给 auto，必须人判断的给 human（写明为什么程序不能代做），
  // 设计内/噪声给 accepted（写明复审期）。**没有第四种**。
  // 同一族用短词归并（匹配是归一化后的 includes），避免为每个变体写一条。

  // ---- auto：盘上/索引面的漂移，有确定对齐动作 ----
  {
    match: '生产签出有只活在盘上的外来改动',
    kind: 'auto',
    verify: 'scripts/heal-worktree-tracked.mjs',
    note: '未入库改动会被索引对齐整批抹掉。正解是"写即入库"：改完立刻 land-file，不留盘上孤儿。',
  },
  {
    match: '生产签出有已暂存但远端没有的新文件',
    kind: 'auto',
    verify: 'scripts/push-queue.mjs',
    note: '暂存但未推 = 一次 reset 就整批蒸发。推上去即消。',
  },
  {
    match: '孤儿删除引用巡检命中',
    kind: 'auto',
    verify: 'scripts/heal-worktree-tracked.mjs',
    note: '索引是陈旧快照留下的 D。reconcileStaleIndexOrphans 就是处置器，前提已保证不含在飞暂存。',
  },
  {
    match: '服务清单快照与注册表漂移',
    kind: 'auto',
    verify: 'scripts/check-service-inventory.mjs',
    note: '快照重采即对齐。尺子出处见 guardian L9187 注释。',
  },
  {
    match: '资源目录同步停更',
    kind: 'auto',
    verify: 'scripts/check-registry-sync-health.mjs',
    note: 'registry-sync 停更 ⇒ 重跑同步腿即可恢复。',
  },
  {
    match: 'account-drift-breach',
    kind: 'accepted',
    reviewAt: '2027-01-31',
    why: '历史 274 封，最后一封 2026-12-02，此后未再报；当前仓内已无该生产者（grep 0 处）⇒ 归档为历史，若复现则说明有旧进程在跑，届时转 human。',
  },

  // ---- human：必须人到场（凭据/包/审核/公网/取舍），程序不代做 ----
  {
    match: '元运维巡检红',
    kind: 'human',
    owner: '李总',
    sla: '当日内',
    why: '元运维是多闸聚合结论，需人看具体哪条红，程序无法代判"该修哪一条"。',
  },
  {
    match: '自开发发起腿不健康',
    kind: 'human',
    owner: '李总',
    sla: '当日内',
    why: '自动派单链带病运行，等于自治链断在半路 —— 这条必须人修，否则后续所有自动化都打折。',
  },
  {
    match: '盘根外流:项目产物出现在声明白名单之外',
    kind: 'human',
    owner: '李总',
    sla: '7 日',
    why: '文件该放哪属整理决策（桌面不许乱放、脚本须归档到项目目录），程序不代搬。',
  },
  {
    match: '逐字回潮',
    kind: 'human',
    owner: '李总',
    sla: '7 日',
    why: '"祖先已声明删除"的路径又回来，须人判断是误删复活还是有意恢复。',
  },
  {
    match: '跨端对齐倒退',
    kind: 'human',
    owner: '李总',
    sla: '7 日',
    why: '四端代码不一致需人改代码，程序不代写业务逻辑。',
  },
  {
    match: 'App 更新卡取不到',
    kind: 'human',
    owner: '李总',
    sla: '7 日',
    why: '应用更新卡要真实安装包，包得人构建上传（Android 审核账号固定 reviewer / Ihui@2026）。',
  },
  {
    match: 'iOS 站点腿长期拿不到可自证的包',
    kind: 'human',
    owner: '李总',
    sla: '7 日',
    why: 'iOS 包涉及签名与 App Store 审核，属人工流程。',
  },
  {
    match: '服务已停但按台账不得自动重启',
    kind: 'human',
    owner: '李总',
    sla: '3 日',
    why: '台账明确这型自愈不会动（有些服务停了是"本就不该起"），必须人判断起还是不起。',
  },
  {
    match: '服务自愈重启预算用完',
    kind: 'human',
    owner: '李总',
    sla: '当日内',
    why: '启动即崩，不是没起 —— 重启再多也没用，须人看崩溃日志。',
  },
  {
    match: '永久保活腿未判定',
    kind: 'human',
    owner: '李总',
    sla: '3 日',
    why: '保活腿状态判不出，需人确认进程与计划任务实况。',
  },
  {
    match: '公网路径探测越阈值',
    kind: 'human',
    owner: '李总',
    sla: '当日内',
    why: '公网可用性需人在外网侧复验（本机探测受链路影响，不能自证）。',
  },
  {
    match: '公网出口 IP 与 EdgeOne 源站期望不一致',
    kind: 'human',
    owner: '李总',
    sla: '当日内',
    why: '出口 IP 变化会导致全公网链路 5xx，需人到 EdgeOne 后台核对源站配置。',
  },
  {
    match: '暴露凭据轮换未判定',
    kind: 'human',
    owner: '李总',
    sla: '当日内',
    why: '凭据是否已轮换只有人知道，程序不可代判（判错会把线上打挂）。',
  },
  {
    match: 'account-lockout',
    kind: 'human',
    owner: '李总',
    sla: '当日内',
    why: '账号锁定需人解锁或确认锁定策略，程序不代改安全策略。',
  },
  {
    match: 'prod-parity-drift',
    kind: 'human',
    owner: '李总',
    sla: '3 日',
    why: '生产与基线不一致，需人确认哪边是准的。',
  },
  {
    match: 'ban-parity',
    kind: 'human',
    owner: '李总',
    sla: '3 日',
    why: '封禁面对账不一致，涉安全口径，须人拍板。',
  },
  {
    match: 'eo-blocked:paused',
    kind: 'human',
    owner: '李总',
    sla: '3 日',
    why: 'EdgeOne 侧被暂停，需人到控制台恢复。',
  },
  {
    match: '家目录改道修复后仍判红',
    kind: 'human',
    owner: '李总',
    sla: '7 日',
    why: '改道后仍红说明还有路径没改到，需人逐个核。',
  },
  {
    match: 'index 烂尾(unmerged)滞留',
    kind: 'human',
    owner: '李总',
    sla: '当日内',
    why: '索引有未合并条目，须人确认是丢弃还是补合并（误操作会丢改动）。',
  },
  {
    match: 'guardian-leg-health-down',
    kind: 'human',
    owner: '李总',
    sla: '当日内',
    why: '守护腿自身不健康 —— 这是"体检医生病了"，必须人先救它。',
  },
  {
    match: 'guard-fatal',
    kind: 'human',
    owner: '李总',
    sla: '当日内',
    why: '守护致命错误，须人介入。',
  },
  {
    match: 'auto-evolve:runner-auth-expired',
    kind: 'human',
    owner: '李总',
    sla: '当日内',
    why: '自治执行凭据过期，只能人重新授权。',
  },

  // ---- accepted：设计内节流 / 噪声 / 动作记录，写明复审期 ----
  {
    match: 'auto-evolve:supply-stall-round',
    kind: 'accepted',
    reviewAt: '2027-01-31',
    why: '供给停滞即停轮，属预算保护，不是故障。',
  },
  {
    match: 'auto-evolve:runner-cancelled',
    kind: 'accepted',
    reviewAt: '2027-01-31',
    why: '轮次被取消（多为超时或让路），属预期。',
  },
  {
    match: 'auto-evolve:nonprogress-park',
    kind: 'accepted',
    reviewAt: '2027-01-31',
    why: '无进展即停车，属预算保护。',
  },
  {
    match: 'self-integrity-undetermined',
    kind: 'accepted',
    reviewAt: '2027-01-31',
    why: '自完整性判不出，已由自完整性巡检覆盖，不单独报人。',
  },
  {
    match: 'compose-deploy;deploy',
    kind: 'accepted',
    reviewAt: '2027-01-31',
    why: '部署动作记录，不是故障。',
  },
]

/** 兜底：任何匹配不上的都归这里，**刻意不是 auto** —— 悬案必须显式暴露，不许被默默放过。 */
export const FALLBACK = { kind: 'untriaged', note: '未登记处置契约 ⇒ 悬案，必须补登记或补处置器' }

/** 按归一化身份查契约。 */
export function lookupContract(rawAlertId) {
  const norm = normalizeAlertId(rawAlertId)
  for (const c of CURE_REGISTRY) {
    if (norm.includes(normalizeAlertId(c.match))) return { ...c, matchedOn: c.match, normalized: norm }
  }
  return { ...FALLBACK, normalized: norm }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
