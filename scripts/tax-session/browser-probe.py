# -*- coding: utf-8 -*-
"""已按机主铁律永久停用（2026-12-15）。

机主明令：禁止新开 Chrome/测试窗口，禁止新建或复制 Chrome 配置目录，自动化/调试/验证
同样禁止自起 Chromium。本脚本的唯一用途就是起测试浏览器，因此整体作废，不再实现任何逻辑。
需要税局会话时，请走「桌面端内置浏览器」或读取机主真实浏览器的 Cookie 库
（scripts/tax-session/read-builtin-cookies.py）。
"""
import sys

print("已停用：按机主铁律，禁止自起 Chromium/测试浏览器。", file=sys.stderr)
sys.exit(2)
