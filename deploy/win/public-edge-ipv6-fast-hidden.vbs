' 隐藏启动并守护公网 IPv4+IPv6 双栈快速 DNS 同步进程（零弹窗；进程异常退出 5 秒后自动拉起）。
On Error Resume Next
Set sh = CreateObject("WScript.Shell")
cmd = """C:\DevEnv\runtimes\node22-lts\node.exe"" ""C:\DevEnv\ihui-prod\deploy\win\watch-public-edge-ipv6-fast.mjs"""
Do
  sh.Run cmd, 0, True
  WScript.Sleep 5000
Loop