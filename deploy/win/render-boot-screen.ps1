# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

$ErrorActionPreference='Stop'
$statePath='D:\DevEnv\state\boot-progress.json'
$outPath='D:\DevEnv\ihui-prod\apps\web\public\boot-7c4f9a2e6b1d8a53.html'
if(-not(Test-Path -LiteralPath $statePath)){exit 0}
$state=Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
$badgeClass=if($state.phase -eq 'ready'){''}elseif($state.phase -eq 'starting'){'warn'}else{'bad'}
$badgeText=if($state.phase -eq 'ready'){"生产已就绪  $($state.summary.ok)/$($state.summary.total)"}elseif($state.phase -eq 'starting'){"启动中  $($state.summary.ok)/$($state.summary.total)"}else{"异常  $($state.summary.ok)/$($state.summary.total)"}
$cards=foreach($s in $state.steps){
  $cls=if($s.status -eq 'ok'){''}elseif($s.status -eq 'warn'){'warn'}else{'bad'}
  "<div class='card $cls'><h3><span class='dot'></span>$($s.name)</h3><p>$($s.detail)</p></div>"
}
$cards=$cards -join ''
$checkTime=([datetime]$state.lastCheckAt).ToString('HH:mm:ss')
$bootTime=([datetime]$state.bootAt).ToString('HH:mm:ss')
$span=[timespan]::FromSeconds([int]$state.uptimeSec)
$uptime="{0}小时{1}分" -f [int]$span.TotalHours,$span.Minutes
$html=@'
<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="60"><title>智汇AI · 生产启动大屏</title><style>
:root{--bg:#0b1020;--line:#24305a;--txt:#e8edff;--muted:#8fa0c8;--ok:#33d17a;--warn:#ffb020;--bad:#ff5c5c}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(1000px 600px at 15% -10%,#1a2a5c 0,transparent 60%),radial-gradient(800px 500px at 100% 0,#123d4a 0,transparent 55%),var(--bg);color:var(--txt);font-family:"Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif;min-height:100vh}
.wrap{max-width:1240px;margin:0 auto;padding:26px 26px 22px}.top{display:flex;justify-content:space-between;align-items:flex-end;gap:18px;border-bottom:1px solid var(--line);padding-bottom:16px}h1{font-size:30px;margin:0 0 6px;letter-spacing:1px}.sub{color:var(--muted);font-size:14px}.badge{font-size:17px;font-weight:700;padding:10px 16px;border-radius:999px;background:rgba(51,209,122,.12);color:var(--ok);border:1px solid rgba(51,209,122,.35);white-space:nowrap}.badge.warn{background:rgba(255,176,32,.12);color:var(--warn);border-color:rgba(255,176,32,.35)}.badge.bad{background:rgba(255,92,92,.12);color:var(--bad);border-color:rgba(255,92,92,.35)}
.meta{display:flex;gap:22px;flex-wrap:wrap;margin:16px 0 20px;color:var(--muted);font-size:13px}.meta b{color:var(--txt);font-weight:600}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}@media(min-width:1500px){.grid{grid-template-columns:repeat(4,1fr)}}.card{min-width:0;background:linear-gradient(180deg,rgba(255,255,255,.05),rgba(255,255,255,.02));border:1px solid var(--line);border-radius:12px;padding:15px 16px 13px;min-height:108px;position:relative;overflow:hidden}.card:after{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--ok)}.card.warn:after{background:var(--warn)}.card.bad:after{background:var(--bad)}.card h3{font-size:16px;margin:0 0 8px;font-weight:600;overflow-wrap:anywhere}.card p{margin:0;color:var(--muted);font-size:12.5px;line-height:1.5;overflow-wrap:anywhere}.dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--ok);margin-right:8px;vertical-align:2px;box-shadow:0 0 10px rgba(51,209,122,.7)}.card.warn .dot{background:var(--warn)}.card.bad .dot{background:var(--bad)}
.foot{margin-top:20px;padding-top:14px;border-top:1px solid var(--line);display:flex;justify-content:space-between;gap:16px;color:var(--muted);font-size:12.5px}a{color:#7fb2ff;text-decoration:none}@media(max-width:640px){.wrap{padding:18px 16px}.top{flex-direction:column;align-items:flex-start}h1{font-size:24px}}
</style></head><body><div class="wrap"><div class="top"><div><h1>智汇AI · 生产启动大屏</h1><div class="sub">生产机 192.168.1.37 · 开机自检与部署进度</div></div><div class="badge __BADGE_CLASS__">__BADGE_TEXT__</div></div><div class="meta"><div>最近检查 <b>__CHECK_TIME__</b></div><div>开机时间 <b>__BOOT_TIME__</b></div><div>已运行 <b>__UPTIME__</b></div><div>自愈 <b>__HEALED__</b> 次</div></div><div class="grid">__CARDS__</div><div class="foot"><div>状态来自最近一次开机自检。生产服务正常时显示绿色；异常时红色并给出原因。</div><div><a href="/admin/monitor/wallboard">进入完整数据大屏（需登录）→</a></div></div></div></body></html>
'@
$html=$html.Replace('__BADGE_CLASS__',$badgeClass).Replace('__BADGE_TEXT__',$badgeText).Replace('__CHECK_TIME__',$checkTime).Replace('__BOOT_TIME__',$bootTime).Replace('__UPTIME__',$uptime).Replace('__HEALED__',[string]$state.summary.healed).Replace('__CARDS__',$cards)
Set-Content -LiteralPath $outPath -Value $html -Encoding UTF8
Write-Host "boot-screen rendered $((Get-Date).ToString('HH:mm:ss'))"



# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
