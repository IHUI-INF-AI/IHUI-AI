// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 隧道看门与 HA 备用连接器的回归锁（2026-12-24）：
// 1) 公网探针必须绕过本机 hosts（*.aizhs.top 指向 127.0.0.1）走真实 Cloudflare 边缘 IP；
// 2) 看门必须同时看护 QUIC/IPv4 与 QUIC/IPv6 两个备用连接器，并在任务缺失时自动补装；
// 3) 安装脚本必须产出带独立 metrics/日志/协议/边缘IP版本的 SYSTEM 任务定义。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const read = (p) => readFileSync(join(ROOT, p), 'utf8')

test('回归锁：看门公网探针用外部 DNS + curl --resolve 强制走真实 Cloudflare 边缘（不被 hosts 劫持到本机）', () => {
  const w = read('deploy/win/watch-cloudflared-tunnel.ps1')
  assert.ok(w.includes('function Resolve-PublicIps'), '必须有外部 DNS 解析函数')
  assert.ok(w.includes("'1.1.1.1'") && w.includes("'223.5.5.5'"), '必须用外部 DNS，避免系统解析命中 hosts')
  assert.ok(w.includes('-Type AAAA'), '必须同时解析 IPv6 边缘地址')
  assert.ok(w.includes("'--resolve'"), '必须用 --resolve 指定真实边缘 IP')
  assert.ok(w.includes('$resolveTo = if ($isV6)'), 'IPv6 地址要按 [addr] 形式传给 --resolve')
  assert.ok(w.includes('localOrigin=$origin'), 'Detail 要记录本机源站直连探针结果')
  assert.ok(w.includes('localOrigin=') && w.includes('OriginProbeHost'), '要有本机源站直连探针以区分源站故障与隧道故障')
})

test('回归锁：看门同时看护协议×IP双栈四条独立路径连接器 B/C/D，支持自动补装与在线副本加速主连接器重启', () => {
  const w = read('deploy/win/watch-cloudflared-tunnel.ps1')
  assert.ok(w.includes('http://127.0.0.1:20242/ready|IHUI-Cloudflared-B|quic|'), '必须有 quic/IPv4 副本 B')
  assert.ok(w.includes('http://127.0.0.1:20243/ready|IHUI-Cloudflared-C|quic|6'), '必须有 quic/IPv6 副本 C')
  assert.ok(w.includes('http://127.0.0.1:20244/ready|IHUI-Cloudflared-D|http2|6'), '必须有 http2/IPv6 副本 D（补齐 TCP/UDP × IPv4/IPv6 四条路径）')
  assert.ok(w.includes('ReplicaSpecs'), '副本规格应为参数化列表')
  assert.ok(w.includes('install-cloudflared-replica.ps1'), '任务缺失时应自动调用安装脚本补装')
  assert.ok(w.includes("'-Protocol'") && w.includes("'-EdgeIpVersion'"), '自动补装要透传协议与边缘 IP 版本')
  assert.ok(w.includes("$repProto = 'quic'") && w.includes("@('quic', 'http2') -contains $f[2]"), '副本规格必须解析协议字段并兼容旧三字段格式')
  assert.ok(w.includes('function Get-AnyReplicaReady') && w.includes('$localThreshold = 2'), '备用连接器在线时主连接器异常连续 2 轮即重启')
  assert.ok(w.includes('replicas = $repObj'), '状态文件要持久化各副本连续失败计数')
})

test('回归锁：常驻快速看门每 10 秒直读四连接器 /ready 与 443 入口链路，连续异常即重启并提升关键进程优先级', () => {
  const g = read('deploy/win/tunnel-fast-guard.ps1')
  const ins = read('deploy/win/install-tunnel-fast-guard.ps1')
  assert.ok(g.includes('127.0.0.1:20241/ready|IHUI-Cloudflared'), '快速看门必须覆盖主连接器 metrics 20241')
  assert.ok(g.includes('127.0.0.1:20242/ready|IHUI-Cloudflared-B'), '快速看门必须覆盖副本 B')
  assert.ok(g.includes('127.0.0.1:20243/ready|IHUI-Cloudflared-C'), '快速看门必须覆盖副本 C')
  assert.ok(g.includes('127.0.0.1:20244/ready|IHUI-Cloudflared-D'), '快速看门必须覆盖副本 D')
  assert.ok(g.includes('readyConnections') && g.includes('$r.Ok'), '必须按 HTTP 200 且 readyConnections>=1 判定连接器可用')
  assert.ok(g.includes('UseProxy = $false'), '本机 metrics 探测不得受系统代理影响')
  assert.ok(g.includes("PriorityClass -ne 'High'") && g.includes("$self.PriorityClass = 'High'"), '必须把 cloudflared 与守护自身提到 High 降低满负载/构建饿死概率')
  assert.ok(g.includes('$CoreServicePorts') && g.includes('8801, 8802, 8803, 8842, 8843, 8851, 8852') && g.includes('netstat.exe') && g.includes('-ano -p tcp'), '必须把核心在线服务监听进程(入口/路由/API/Web/AI)一并保持 High 优先级')
  assert.ok(g.includes('Invoke-RouterWatch') && g.includes('http://127.0.0.1:8801/__bg/status') && g.includes('http://127.0.0.1:8802/__bg/status') && g.includes('IHUI-WEB-ROUTER') && g.includes('IHUI-API-ROUTER'), '必须守护 Web/API 路由自身存活并在僵死时重启对应路由服务')
  assert.ok(g.includes('$AiHealthUrl') && g.includes('http://127.0.0.1:8803/health') && g.includes('IHUI-AI-SERVICE') && g.includes("'__aiservice__'") && g.includes('AI 服务(8803)'), '必须守护 AI 服务 8803 /health，僵死时重启 IHUI-AI-SERVICE')
  assert.ok(g.includes('function Invoke-ActiveColorWatch') && g.includes('web-bluegreen.json') && g.includes('api-bluegreen.json') && g.includes('IHUI-WEB-') && g.includes('IHUI-API-') && g.includes("'__webactive__'") && g.includes("'__apiactive__'"), '必须直探 Web/API 蓝绿活跃色端口健康，单色异常重启该色、双色皆挂时拉起备色')
  assert.ok(g.includes("$WebHealthPath = '/health'"), 'Web 活跃色探针必须用零依赖静态 /health，禁止用首页 SSR 防止构建高负载误报假死')
  assert.ok(g.includes('function Get-CurlHttpCodeConfirmed') && g.includes("$second -eq '200'"), '瞬时单次探针失败必须立即复测，复测 200 按健康处理，避免部署高负载误重启')
  assert.ok(g.includes("Get-CurlHttpCodeConfirmed @('-H', 'Host: 127.0.0.1', ('http://127.0.0.1:' + $activePort + $healthPath)) 3"), '活跃色健康探针必须走二次确认')
  assert.ok(g.includes("Get-CurlHttpCodeConfirmed @('-H', 'Host: 127.0.0.1', $probeUrl) 3"), '路由/AI 状态探针必须走二次确认')
  assert.ok(g.includes("Get-CurlHttpCodeConfirmed @('-H', ('Host: ' + $EdgeProbeHost), $EdgeProbeUrl) 3"), '443 入口链路探针必须走二次确认')
  assert.ok(g.includes('$r2 = Get-ConnectorReady $readyUrl'), 'cloudflared 连接器 /ready 探测失败必须立即复测一次再计异常')
  assert.ok(g.includes('Test-CloudflareEdgeTcp') && g.includes('跳过重启'), '本机外网不可达时不得盲目重启连接器')
  assert.ok(g.includes('/End /TN $task') && g.includes('/Run /TN $task'), '连续异常达到阈值时要重启对应计划任务')
  assert.ok(g.includes('Invoke-EdgeFrontWatch') && g.includes("https://127.0.0.1/api/health") && g.includes('EdgeLocalProbeUrl') && g.includes('$targetSvc = $EdgeServiceName') && g.includes('Restart-Service -Name $targetSvc'), '必须每轮守护 443 入口链路并在转发器假死时重启服务')
  assert.ok(g.includes('主源1443=') && g.includes('备源8443=') && g.includes('跳过重启'), '主备源同时异常时不得盲目重启入口转发器')
  assert.ok(g.includes('Test-LocalPortOpen 1443') && g.includes('EdgeLocalServiceName') && g.includes('疑似主源假死'), '主源端口在监听但 HTTP 无响应时必须重启主源 IHUI-LOCAL-EDGE，而不是误重启转发器')
  assert.ok(g.includes('[switch]$Once'), '要支持单轮自检模式')
  assert.ok(ins.includes('S-1-5-18') && ins.includes('BootTrigger') && ins.includes('MultipleInstancesPolicy>IgnoreNew'), '常驻任务必须是 SYSTEM + 开机启动 + 防重入')
  assert.ok(ins.includes('<Repetition>') && ins.includes('<Interval>PT2M</Interval>') && ins.includes('<StopAtDurationEnd>false</StopAtDurationEnd>'), '常驻看门任务必须每 2 分钟重复触发且不设停止时长，异常退出后自动拉起（运行中用 IgnoreNew 防重入）')
  assert.ok(ins.includes('IHUI-AI-SERVICE') && ins.includes('AI 服务(8803)'), '任务描述需覆盖 AI 服务守护')
  assert.ok(ins.includes('-WindowStyle Hidden') && ins.includes('[Text.Encoding]::Unicode'), '必须隐藏窗口并以 UTF-16 写任务 XML')
  assert.ok(ins.includes('PT0S') && ins.includes('tunnel-fast-guard.ps1'), '常驻任务不设超时并指向快速看门脚本')
})

test('回归锁：安装脚本生成 SYSTEM 开机任务，独立 metrics/日志，支持 quic 与指定边缘 IP 版本', () => {
  const ins = read('deploy/win/install-cloudflared-replica.ps1')
  assert.ok(ins.includes('S-1-5-18') && ins.includes('BootTrigger') && ins.includes('MultipleInstancesPolicy>IgnoreNew'), 'SYSTEM + 开机触发 + 防重入')
  assert.ok(ins.includes("'--no-autoupdate --config \"'") && ins.includes('" --metrics \' + $MetricsAddr') && ins.includes("' --protocol '"), '参数拼装必须包含配置/独立 metrics/协议')
  assert.ok(ins.includes("' --edge-ip-version '"), '必须支持 --edge-ip-version')
  assert.ok(ins.includes("' tunnel run'"), '子命令必须是 tunnel run')
  assert.ok(ins.includes('[Text.Encoding]::Unicode'), '任务 XML 声明的 UTF-16 必须按 UTF-16 写盘（否则 schtasks 报 Description XML 解析错误）')
  assert.ok(ins.includes('REPLICA_READY=') && ins.includes('ReadyWaitSec'), '安装后必须等 metrics /ready=200 才算成功')
})

test('回归锁：scripts/ops 转发壳原样透传参数，不再用旧默认值覆盖真相源', () => {
  const shim = read('scripts/ops/watch-cloudflared-tunnel.ps1')
  assert.ok(shim.includes('foreach ($k in $PSBoundParameters.Keys)'), '只透传显式传入的参数')
  assert.ok(shim.includes('ReplicaSpecs'), '必须声明副本参数才能透传')
  assert.ok(shim.includes('http://127.0.0.1:20244/ready|IHUI-Cloudflared-D|http2|6'), '壳默认副本规格要包含 http2/IPv6 副本 D')
  assert.ok(shim.includes('[int]$CooldownSec = 300'), '壳默认值要与真相源一致（300s）')
})

test('回归锁：单域名探针 000 而其他域名与源站均 200 时，只记边缘波动不得重启主连接器', () => {
  const w = read('deploy/win/watch-cloudflared-tunnel.ps1')
  assert.ok(w.includes('PartialPublic = ($hasPublicBad -and ($publicOkCount -gt 0))'), '要识别部分域名异常')
  assert.ok(
    w.includes('if ($health.PartialPublic -and (-not $health.LocalBad) -and (-not $health.OriginBad))'),
    '部分域名异常且本机源站/localReady 正常时不得进入重启分支',
  )
  assert.ok(w.includes('判定边缘探针波动不重启'), '日志要明确记录不重启原因')
})