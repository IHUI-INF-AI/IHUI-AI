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

test('回归锁：看门同时看护 IP双栈备用连接器 B/C，支持自动补装与在线副本加速主连接器重启', () => {
  const w = read('deploy/win/watch-cloudflared-tunnel.ps1')
  assert.ok(w.includes('http://127.0.0.1:20242/ready|IHUI-Cloudflared-B|'), '必须有 quic/IPv4 副本 B')
  assert.ok(w.includes('http://127.0.0.1:20243/ready|IHUI-Cloudflared-C|6'), '必须有 quic/IPv6 副本 C')
  assert.ok(w.includes('ReplicaSpecs'), '副本规格应为参数化列表')
  assert.ok(w.includes('install-cloudflared-replica.ps1'), '任务缺失时应自动调用安装脚本补装')
  assert.ok(w.includes("'-EdgeIpVersion'"), '自动补装要透传边缘 IP 版本')
  assert.ok(w.includes('function Get-AnyReplicaReady') && w.includes('$localThreshold = 2'), '备用连接器在线时主连接器异常连续 2 轮即重启')
  assert.ok(w.includes('replicas = $repObj'), '状态文件要持久化各副本连续失败计数')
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
  assert.ok(shim.includes('[int]$CooldownSec = 300'), '壳默认值要与真相源一致（300s）')
})
