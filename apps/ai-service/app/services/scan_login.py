# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="assignment"

"""扫码登录服务(2026-07-30 新增)。

需求:用户希望"在项目内置浏览器(WorkPanel)里扫码登录第三方平台,
自动保存 cookies 到后端账号"。

实现:
- 任务存储:P2 修复(2026-08-06)后 Redis 优先(`scan_login:task:{task_id}`,多实例共享),
  Redis 不可用时降级为进程内 dict;每个扫码任务 = {platform, user_id, status, cookies, qr_image}
- 后台线程:启动 Playwright Chromium → 打开平台登录页 → 持续截图 → 检测登录态
- 登录态判定:cookies 出现目标字段 / URL 跳转 / 出现用户头像
- 登录成功:提取相关 cookies → 调用账号更新 API → 标记任务完成
- 截图接口:前端轮询拉取二维码截图,在 WorkPanel 弹窗中显示

设计:
- 复用 screenshot_service 的单例 sync Browser(避免重复启动)
- 任务用 UUID 管理,默认 5 分钟超时
- 完成后自动关闭 context,保留任务结果 5 分钟供前端拉取
"""
from __future__ import annotations

import asyncio
import base64
import contextlib
import json
import os
import queue
import re
import threading
import time
import uuid
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

from ..core.config import settings
from ..core.logging import get_logger
from .publish.credential_history import apply_credentials_update
from .publish.platform_cookie_domains import filter_platform_cookies

logger = get_logger(__name__)


# ---------------------------------------------------------------------------
# 平台登录配置:登录 URL + 期望 cookie 字段 + 登录后跳转 URL 特征
# ---------------------------------------------------------------------------
PLATFORM_SCAN_CONFIG: dict[str, dict[str, Any]] = {
    "zhihu": {
        "name": "知乎",
        "login_url": "https://www.zhihu.com/signin",
        "success_cookies": ["z_c0"],
        "success_url_pattern": r"^https?://(www\.)?zhihu\.com/?($|#|\?)|/people/|/follow",
        "fallback_url_pattern": r"^https?://(www\.)?zhihu\.com/?$",
        # 2026-09-30 实测:默认 tab 即「打开知乎App」码,链路本就可用;早期合成点击
        # 不触发(监听绑内层节点),2026-12-23 改走真实按钮 locator + prefer_wechat:
        # 用户要求能微信登录的一律微信登录,默认码还在也必须先切微信。
        "prefer_wechat": True,
        "scan_tab_selectors": ('button.Login-socialButton:has(svg.ZDI--Wechat24)',),
        # 2026-12-23 实测:点微信后新开 open.weixin.qq.com 弹窗页(img.js_qrcode_img),
        # 主页面仍留着知乎 App 默认码;必须取微信弹窗页的码图,不能再抓主页面默认码接口。
        "qr_image_selectors": ("img.js_qrcode_img",),
    },
    "bilibili": {
        "name": "B站",
        "login_url": "https://passport.bilibili.com/login",
        "success_cookies": ["SESSDATA", "DedeUserID"],
        "success_url_pattern": r"^https?://(www\.)?bilibili\.com/?($|#|\?)|bilibili\.com/index",
        # 2026-09-30 探针实测:登录页有 span.btn.wechat「微信登录」按钮(此前判断有误)
        "prefer_wechat": True,
        "scan_tab_selectors": ('.sns__item:has(.sns__icon--wechat)',),
        # 2026-12-23 实测:旧 span.btn.wechat 已失效,真实微信入口是 div.sns__item;
        # 点击后出 open.weixin.qq.com 微信登录码。
        "qr_image_selectors": ("img.js_qrcode_img",),
    },
    "xiaohongshu": {
        "name": "小红书",
        "login_url": "https://www.xiaohongshu.com/explore",
        "success_cookies": ["web_session"],  # 2026-09-15:剔除 webId/a1 登录前游客 cookie,避免误报
        "success_url_pattern": r"^https?://(www\.)?xiaohongshu\.com/explore",
        # 2026-12-24:未登录访问 /explore 会跳 /login 且同样下发游客 web_session;必须同时命中登录后 URL,
        # 否则强制新扫码时会立刻把游客 cookie 误判成登录成功。
        "require_url_match": True,
        # 2026-12-24:游客进 /explore 时页面仍显示「登录探索更多内容」,仅有 web_session 不算登录;
        # 命中 cookie 还必须确认页面没有登录层文字,避免二维码过期回跳后又被误判成功。
        "require_login_layer_absent": True,
        # 2026-09-30 探针实测:登录层有 .tip-text.wechat 微信入口(图标+文本)
        "prefer_wechat": True,
        "scan_tab_selectors": ('.tip-text.wechat',),
    },
    "weibo": {
        "name": "微博",
        "login_url": "https://passport.weibo.com/sso/signin?entry=miniblog&source=miniblog&disp=popup&url=https%3A%2F%2Fweibo.com%2Fu%2F0",
        "success_cookies": ["SUB", "MLOGIN"],
        "success_url_pattern": r"weibo\.com/u/\d+",
        # 2026-09-30 探针实测:登录页有「微信登录」span(cursor-pointer)
        "prefer_wechat": True,
        "scan_tab_selectors": ('span:has-text("微信登录")',),
    },
    "douyin": {
        "name": "抖音",
        "login_url": "https://www.douyin.com/",
        "success_cookies": ["sessionid", "uid_tt", "sid_tt"],
        "success_url_pattern": r"douyin\.com/$",
        # 2026-09-30 探针实测:抖音登录页无任何微信入口(全平台唯一),走 App 扫码。
        # 登录弹层自动弹出、默认「扫码登录」tab 即 App 码,链路本就可用。
        # 码是动画合成渲染(#animate_qrcode_container,无独立 img/canvas/bg 载体,
        # iframe/shadow 穿透亦无)→ 对码容器元素级截图,只有码区无页面杂物。
        "qr_element_screenshot": "#animate_qrcode_container",
    },
    "kuaishou": {
        "name": "快手",
        "login_url": "https://www.kuaishou.com/",
        "success_cookies": ["userId", "kuaishou.server.web_st"],
        "success_url_pattern": r"kuaishou\.com/$",
        # 2026-12-23 实测:www 首页无头访问会被风控返回 JSON 接口页,改走快手创作者
        # 服务平台的 passport 登录页(与 cp.kuaishou.com 回调配套,同属 .kuaishou.com 会话)。
        # 页面仅「扫码登录 / 密码登录 / 验证码登录」,无微信入口。
        "login_url": "https://passport.kuaishou.com/pc/account/login/?sid=kuaishou.web.cp.api&callback=https%3A%2F%2Fcp.kuaishou.com%2Fprofile",
        "success_url_pattern": r"cp\.kuaishou\.com/(profile|rest/infra/sts)|kuaishou\.com/$",
        # 2026-12-23 实测:该页默认停在「密码登录」表单,必须点左上「扫码登录」tab 才出码。
        "scan_tab_selectors": ('text=扫码登录',),
    },
    "csdn": {
        "name": "CSDN",
        "login_url": "https://passport.csdn.net/login",
        "success_cookies": ["UserName", "UserToken", "UserSecret"],
        "success_url_pattern": r"^https?://(www\.)?csdn\.net/?($|#|\?)|blog\.csdn\.net",
        # 2026-09-30 探针实测:有「微信登录」tab(实测时已是 tabs-active,点击幂等)
        "prefer_wechat": True,
        "scan_tab_selectors": ('span:has-text("微信登录")',),
    },
    "juejin": {
        "name": "掘金",
        "login_url": "https://juejin.cn/login",
        "success_cookies": ["sessionid", "signatureId"],
        "success_url_pattern": r"^https?://(www\.)?juejin\.cn/?($|#|\?)|/dashboard",
        # 2026-09-30 实测:右侧「扫码登录」默认即掘金 App 码。
        # 2026-12-23 用户要求微信优先:登录页有微信图标(img.oauth-btn[alt="微信"]),
        # 点开微信 OAuth 弹窗;上下文其它页截图/共享 cookie 检测已覆盖弹窗形态。
        "prefer_wechat": True,
        "scan_tab_selectors": ('img.oauth-btn[alt="微信"]',),
        # 2026-12-23 实测:点微信后新开 open.weixin.qq.com 弹窗页(img.js_qrcode_img),
        # 主页面 img.qrcode-img 仍是掘金 App 默认码,不可再取主页面旧码。
        "qr_image_selectors": ("img.js_qrcode_img",),
    },
    "shipinhao": {
        "name": "视频号",
        "login_url": "https://channels.weixin.qq.com/login",
        "success_cookies": ["wxuin", "wxsid", "web_login_channel"],
        "success_url_pattern": r"channels\.weixin\.qq.com/(home|creator)",
        # 视频号网页端只能用微信扫码登录,提示语按微信说明,不写不存在的「视频号 App」。
        "wechat_scan": True,
    },
    # ===== 第二批:友好 API 平台(2026-08-01 扩展)=====
    "cnblogs": {
        "name": "博客园",
        "login_url": "https://account.cnblogs.com/signin",
        "success_cookies": [".CNBlogsCookie", "CnblogsAdministrator"],
        "success_url_pattern": r"account\.cnblogs\.com/|cnblogs\.com/mvc/news.aspx",
        # 2026-12-23 实测:登录页「第三方登录」第一项就是微信图标按钮,
        # 点击后新开微信扫码页(wechat-mp),按用户要求微信优先。
        "prefer_wechat": True,
        "scan_tab_selectors": ('button:has(img[src*="oauth/WeChat.png"])',),
    },
    "segmentfault": {
        "name": "思否",
        "login_url": "https://segmentfault.com/user/login",
        "success_cookies": ["SFSSID"],  # 2026-09-15:剔除 PHPSESSID(登录页即存在的服务端会话)
        "success_url_pattern": r"segmentfault\.com/u/",
        # 2026-09-29:登录页默认是密码表单,扫码入口是"微信登录"按钮 —— 通用文案清单
        # (扫码登录/二维码登录/微信扫码…)在思否页面上一个都匹配不到,二维码永远出不来。
        "prefer_wechat": True,
        "scan_tab_selectors": ('button:has-text("微信登录")',),
    },
    "oschina": {
        "name": "开源中国",
        # 2026-09-30 实测:旧 /action/user/hash_login 已废弃(curl 直连 403/带 referer 404),
        # 且 WAF 会把无指纹的 Playwright 请求挂到 30s 超时 —— 这就是该平台"打不开登录页"的真因。
        # 首页「登录/注册」按钮现指向 /home/login,直达它。
        "login_url": "https://www.oschina.net/home/login",
        "success_cookies": ["_user_token", "osc"],
        # 2026-09-30 补首页特征:wx 扫码确认后回调落地页是 www.oschina.net/ 首页,
        # 旧特征(oschina.net/u/N | my.oschina.net)永远匹配不到它。
        "success_url_pattern": (
            r"oschina\.net/u/\d+|my\.oschina\.net|^https?://(www\.)?oschina\.net/?($|#|\?)"
        ),
        # 2026-09-30 自适应登录检测(名单过时自愈)。实证:页面已登录(oschina 首页+
        # 头像)而 _user_token/osc 双双不命中,publish_accounts 里 oschina 账号历史 0 ——
        # 检测循环活着(截图持续更新)却永不翻 success,唯一存活解释是名单过时。
        # 判据:整页跳过授权页 → 回本域非登录页 → cookie 罐出现基线之外的新名字。
        # 落库走 _collect_platform_relevant 的域名归属表,不依赖 success_cookies 名单。
        "adaptive_oauth": {
            "oauth_url_pattern": r"^https?://open\.weixin\.qq\.com/",
            "site_url_pattern": r"^https?://([^/?#]+\.)?oschina\.net(:\d+)?(/|$|\?)",
        },
        # 2026-09-30 探针实锤:该页有微信登录(第三方图标行 #icon-wx),但**必须先勾协议**,
        # 否则前端直接吞掉微信图标的点击(0 请求 0 跳转)。顺序点击计划两步:
        #   ① 勾协议 —— 只能点视觉盒 `label.login-agreement span.ant-checkbox`:
        #      点 `input.ant-checkbox-input` 被 antd 覆盖层挡住(Playwright 命中检测失败),
        #      点整条 label 会落在中心的《服务条例》链接上(弹出新页而不翻勾,实测 clicked=True
        #      而 checked 不变)—— 点击"成功"不等于勾上了,判据要验状态。
        #   ② 点微信图标 —— 主页随即整页跳到 open.weixin.qq.com/connect/qrconnect,
        #      码就在主页 DOM 的 img 里(与头条纯 HTTP 通道同一形态)。
        "prefer_wechat": True,
        "scan_tab_selectors": (
            ("label.login-agreement span.ant-checkbox", "svg:has(use[*|href*='icon-wx'])"),
        ),
        # 微信官方码原图(服务端拉取,和头条同款"直接获取"),不再给登录页截图。
        "qr_image_selectors": ('img[src*="connect/qrcode"]',),
    },
    "jianshu": {
        "name": "简书",
        "login_url": "https://www.jianshu.com/sign_in",
        "success_cookies": ["remember_user_token", "_jianshu_session"],
        "success_url_pattern": r"jianshu\.com/u/|jianshu\.com/writer",
        # 2026-12-23 用户要求微信优先:简书登录页有微信入口 a#weixin,
        # target=_blank 打开微信 OAuth 弹窗;共享 cookie + 上下文弹窗截图可承载。
        "prefer_wechat": True,
        "scan_tab_selectors": ('a#weixin',),
    },
    # ===== 第三批:六大号平台(2026-08-01 扩展)=====
    "baijiahao": {
        "name": "百家号",
        "login_url": "https://baijiahao.baidu.com",
        "success_cookies": ["BDUSS", "STOKEN"],  # 2026-09-15:剔除 BAIDUID 统计 cookie
        "success_url_pattern": r"baijiahao\.baidu\.com/(ucui|home)",
        # 2026-12-23 实测登录页首屏只有「登录/注册百家号」按钮,无微信入口;
        # 点击后弹出百度账号登录层(账号密码/短信/百度APP扫码),必须取弹层内二维码。
        # 页面底部另有一枚推广用的下载二维码,会误导「已自带码」判定,故强制点击登录入口。
        "force_entry_click": True,
        "scan_tab_selectors": ('button:has-text("登录/注册百家号")',),
        "qr_image_selectors": ('img.tang-pass-qrcode-img',),
    },
    "qq": {
        "name": "企鹅号",
        # 2026-09-29 实测:/userAuth/login 已 404;根域 om.qq.com/ 会重定向到 /userAuth/index(真登录页),直达少一跳
        "login_url": "https://om.qq.com/userAuth/index",
        # 2026-12-23 实测新登录页:微信登录作为第一入口;微信扫码后回落 om.qq.com 主站,
        # 会话 cookie 以 omtoken/omaccesstoken/userid 为主(见 cookie_session.py 归属表),
        # 同时保留旧 QQ 扫码体系的 p_skey/ptcz,两种登录方式都能判成功。
        "success_cookies": ["omtoken", "omaccesstoken", "userid", "p_skey", "ptcz"],
        "success_url_pattern": r"om\.qq\.com/(main|companion)",
        # 2026-12-23 实测新页面(lv2):点「微信登录」方式卡(.lv2-login-way)会弹
        # 「服务协议和隐私策略」确认层,点其中的「同意并继续」后才切换到微信扫码;
        # 旧版 span.tab-text/QQ登录 tab 已不存在。
        "prefer_wechat": True,
        "scan_tab_selectors": (
            ('.lv2-login-way:has-text("微信登录")', 'button:has-text("同意并继续")'),
        ),
    },
    "dayihao": {
        "name": "大鱼号",
        "login_url": "https://mp.dayu.com",
        "success_cookies": ["_tb_token_", "cookie2", "unb"],
        "success_url_pattern": r"mp\.dayu\.com/(dashboard|home)",
    },
    "netease": {
        "name": "网易号",
        "login_url": "https://mp.163.com/login.html",
        "success_cookies": ["P_INFO", "S_INFO", "NTES_CMT_USER_INFO"],
        "success_url_pattern": r"mp\.163\.com/(media|home)",
        # 2026-12-23 实测:网易号登录框在跨域 iframe(dl.reg.163.com)里,
        # 只有「邮箱登录 / 手机号登录」,没有启用扫码/微信入口(扫码按钮带 f-dn 隐藏,
        # needQrLogin 未开启)。因此本平台走专用表单登录,不走截图扫码。
        "login_mode": "form",
        "login_hint": "网易号不支持扫码或微信登录，仅支持邮箱+密码或手机号验证码登录",
    },
    "sohu": {
        "name": "搜狐号",
        # 2026-09-29 实测:/mp/login 与 /login 均 404/跳走;登录弹层挂在首页,
        # 点"登录"(.navigation-login-wrap .login)弹出(极少数情况开新窗,点击跨页兜底)
        "login_url": "https://mp.sohu.com/",
        "success_cookies": ["sct", "_mp_key"],  # 2026-09-15:剔除 SUV/IPLOC 统计/地域 cookie
        "success_url_pattern": r"mp\.sohu\.com/(mp4|home)",
        # 2026-09-29 实测:登录层默认"账号登录"表单,扫码入口是"其他方式"排的
        # 微信圆标(.third .wx),点完 [class*="qrcode"] img 160×160 出现在页面里
        "prefer_wechat": True,
        "scan_tab_selectors": (
            ('.navigation-login-wrap .login', '.third .wx'),
        ),
    },
    "sina": {
        "name": "新浪看点",
        "login_url": "https://login.sina.com.cn/signup/signin.php",
        "success_cookies": ["SCF", "SUB", "SUBP", "ALF"],
        "success_url_pattern": r"login\.sina\.com\.cn/cgi|weibo\.com/u/",
        # 2026-09-30 探针实测:登录页 span[微信登录] 点击后出真微信官方码
        # (open.weixin.qq.com/connect/qrcode)→ 接入微信码通道
        "prefer_wechat": True,
        "scan_tab_selectors": ('span:text("微信登录")',),
    },
    # ===== 视频平台(2026-08-01 扩展)=====
    "xigua": {
        "name": "西瓜视频",
        "login_url": "https://studio.ixigua.com/login",
        "success_cookies": ["sessionid", "uid_tt", "sid_tt"],
        "success_url_pattern": r"studio\.ixigua\.com/(main|dashboard)",
    },
    "haokan": {
        "name": "好看视频",
        "login_url": "https://haokan.baidu.com",
        "success_cookies": ["BDUSS", "STOKEN"],  # 2026-09-15:剔除 BAIDUID 统计 cookie
        "success_url_pattern": r"haokan\.baidu\.com/(u|creator)",
        # 2026-12-23 实测:首页点「登录」弹层底部第三方登录有微信入口
        # (a.phoenix-btn-item[data-title="weixin"]),点击后新开 open.weixin.qq.com 微信码。
        "prefer_wechat": True,
        "scan_tab_selectors": (
            ("[class*=\"top-rightinfo-unlogin\"]", 'a.phoenix-btn-item[data-title="weixin"]'),
        ),
        "qr_image_selectors": ("img.js_qrcode_img",),
    },
    # ===== 第四批:SEO/GEO 高权重平台(2026-08-01 扩展)=====
    "baidu_zhidao": {
        "name": "百度知道",
        "login_url": "https://passport.baidu.com/v2/?login",
        "success_cookies": ["BDUSS", "STOKEN"],
        "success_url_pattern": r"passport\.baidu\.com/center|zhidao\.baidu\.com",
        # 2026-09-30 探针实测:百度统一登录层第三方行(.pass-phoenix-btn)微信图标
        # 点击后出微信码(passport.baidu.com/v2/api/qrcode)→ 接入;扫码确认后
        # BDUSS 登录态照常发放,success_cookies 检测不变
        "prefer_wechat": True,
        "scan_tab_selectors": ('.pass-phoenix-btn a:has-text("微信")',),
    },
    "baidu_tieba": {
        "name": "百度贴吧",
        "login_url": "https://passport.baidu.com/v2/?login",
        "success_cookies": ["BDUSS", "STOKEN", "TIEBA_USERTYPE"],
        "success_url_pattern": r"tieba\.baidu\.com/(index|home)",
        # 2026-09-30 探针实测:与百度知道同一 passport 登录层,微信图标同款可点出码
        "prefer_wechat": True,
        "scan_tab_selectors": ('.pass-phoenix-btn a:has-text("微信")',),
    },
    "douban": {
        "name": "豆瓣",
        "login_url": "https://accounts.douban.com/passport/login",
        "success_cookies": ["dbcl2", "ck"],
        "success_url_pattern": r"accounts\.douban\.com/passport|douban\.com/mine",
        # 2026-09-30 探针实测:登录表单第三方图标 a.link-3rd-wx 点击后出**真微信官方码**
        # (open.weixin.qq.com/connect/qrcode,160px)→ 接入
        "prefer_wechat": True,
        "scan_tab_selectors": ('a.link-3rd-wx',),
    },
    "36kr": {
        "name": "36氪",
        "login_url": "https://36kr.com/signin",
        "success_cookies": ["kr_user_id", "kr_security_id"],
        "success_url_pattern": r"36kr\.com/user/|36kr\.com/newsflashes",
        # 2026-12-23 实测:/signin 正文是空页壳,登录入口在顶部「登录」弹层里;
        # 弹层底部「其他登录方式」第一项 .entries .wechat 打开微信授权弹窗。
        "prefer_wechat": True,
        "scan_tab_selectors": (
            (".kr-header-content .user-login .text", ".kr-passport .entries .wechat"),
        ),
        "qr_image_selectors": ("img.js_qrcode_img",),
    },
    "huxiu": {
        "name": "虎嗅网",
        "login_url": "https://www.huxiu.com/user/login",
        "success_cookies": ["huxiu_user_token"],
        "success_url_pattern": r"huxiu\.com/user/\d+|huxiu\.com/member",
    },
    "tmtmedia": {
        "name": "钛媒体",
        "login_url": "https://www.tmtpost.com/login",
        "success_cookies": ["tmtpost_email", "user_id", "tmtpost_*"],
        "success_url_pattern": r"tmtpost\.com/user/|dao\.tmtpost\.com",
        # 2026-12-23 实测:登录页展示第三方登录区,微信入口 a.sns-btn.wechat
        # 触发页面已挂载的 WxLogin(#wechat_qr)二维码;按用户要求微信优先。
        "prefer_wechat": True,
        "scan_tab_selectors": ("a.sns-btn.wechat",),
    },
    "acfun": {
        "name": "AcFun",
        "login_url": "https://www.acfun.cn/login",
        "success_cookies": ["acPasstoken", "ac_username"],
        "success_url_pattern": r"acfun\.cn/u/|acfun\.cn/member",
    },
    "lofter": {
        "name": "LOFTER",
        "login_url": "https://www.lofter.com/login",
        "success_cookies": ["LOFTER_PERSISTENT"],
        "success_url_pattern": r"lofter\.com/assign|lofter\.com/home",
        # 2026-12-23 实测:登录页底部有微信图标链接 open.weixin.qq.com,点击后
        # 整页跳转微信授权页(img.js_qrcode_img),按用户要求优先微信登录。
        "prefer_wechat": True,
        "scan_tab_selectors": ('a[href*="open.weixin.qq.com"]',),
        "qr_image_selectors": ("img.js_qrcode_img",),
    },
    "zhihu_daily": {
        "name": "知乎日报",
        # 2026-09-29 实测:daily.zhihu.com/login 404,日报无独立 Web 登录 —— 复用
        # 知乎主站扫码:z_c0 种在 .zhihu.com,天然覆盖 daily 子域(success_cookies 本就只认 z_c0)
        "login_url": "https://www.zhihu.com/signin",
        "success_cookies": ["z_c0"],  # 2026-09-15:剔除 d_c0 登录前游客 cookie
        "success_url_pattern": r"daily\.zhihu\.com/account|^https?://(www\.)?zhihu\.com/?($|#|\?)|/people/|/follow",
        # 2026-12-23:复用知乎登录页,同步沿用知乎的微信优先入口与码链接捕获。
        "prefer_wechat": True,
        "scan_tab_selectors": ("button.Login-socialButton:has(svg.ZDI--Wechat24)",),
        "qr_image_selectors": ("img.js_qrcode_img",),
    },
    "people": {
        "name": "人民网",
        "login_url": "https://login.peopleweb.com.cn/login",
        # 2026-09-15 终审修复:JSESSIONID 是 Java 框架通用会话 cookie,登录页一打开就存在,
        # 仅靠 cookie 必然误报 → 必须同时命中登录后 URL 才判定成功
        "success_cookies": ["JSESSIONID"],
        "success_url_pattern": r"login\.peopleweb\.com\.cn/(success|home)",
        "require_url_match": True,
    },
    "china_news": {
        "name": "中国新闻网",
        "login_url": "https://www.chinanews.com.cn/member/login",
        "success_cookies": ["cnUserP"],
        "success_url_pattern": r"chinanews\.com\.cn/member/(center|home)",
    },
    "hupu": {
        "name": "虎扑社区",
        "login_url": "https://passport.hupu.com/iframe/login",
        "success_cookies": ["hupu_username", "hupu_uid"],
        "success_url_pattern": r"passport\.hupu\.com/iframe/loginSuccess|my\.hupu\.com",
    },
    # ===== 第五批:API/OAuth 平台扫码兜底(2026-09-16 补齐)=====
    # 背景:批量扫码队列此前对 youtube/toutiao/wechat 报
    # "未找到该平台登录页配置"——这些平台在前端 PLATFORM_SCHEMAS(36 个)中
    # 存在但缺扫码配置。与 douyin/kuaishou(oauth 类型已有扫码配置)同一设计:
    # 扫码捕获浏览器登录态 cookies 保存到账号;API 凭据发布仍走各自的凭据配置。
    "youtube": {
        "name": "YouTube",
        "login_url": "https://accounts.google.com/ServiceLogin?continue=https%3A%2F%2Fwww.youtube.com%2F",
        # Google 会话 cookie(域名 .google.com/.youtube.com 均可取到)
        "success_cookies": ["SID", "HSID", "SSID", "SAPISID", "__Secure-1PSID"],
        # 登录页在 accounts.google.com(path 含 login → _url_is_login_page 拦住),
        # 登录成功后 continue 跳回 youtube.com 首页
        "success_url_pattern": r"^https?://(www\.)?youtube\.com/?($|#|\?)",
        "require_url_match": True,
    },
    "toutiao": {
        "name": "今日头条",
        "login_url": "https://www.toutiao.com/",
        # 2026-09-29 剔除 tt_scid:它是字节跳动设备追踪 cookie,游客访问首页就带,
        # 曾导致"打开首页 3 秒未扫码即假成功"(任一命中即判登录,_cookie_hits 是 any 语义)。
        # 真正的登录会话 cookie 只有 sid_tt / sessionid(未登录时不存在)。
        "success_cookies": ["sid_tt", "sessionid"],
        "success_url_pattern": r"^https?://(www\.)?toutiao\.com/?($|#|\?)|mp\.toutiao\.com/(dashboard|home|main)",
        # 2026-09-29 微信扫码通道(纯 HTTP,不起浏览器):用户要微信码而非头条 App 码。
        # 链路 = wap_login 302 直出**新鲜 state** 的 qrconnect → 页内 fordevtool 取
        # uuid → /connect/qrcode/{uuid} 即微信官方码 → 长轮询 405 拿 wx_code
        # → login_success 302 链 cookie 落袋。
        # ⚠️ Playwright 点击式 OAuth 已定性死路勿回头:头条前端对 CDP 通道确定性拦截
        # (三轮对照实验 v12-v15,协议勾选/隐身参数/精确 aria 点击全无效,0 微信请求);
        # 直接命中 wap_login 服务端端点则完全绕开前端。state 每任务新鲜生成,
        # 无会话绑定校验(fake code 探针:2h 前的 state 仍走通 callback 链)。
        "http_flow": "toutiao_wechat",
    },
    # 2026-09-29 双通道共存:伪平台,复用通用 Playwright 流走"头条 App 扫码"原生码,
    # 供微信未绑定头条的用户兜底。落库/cookie 归属经 account_platform 归并回 toutiao,
    # 账号不会分裂成两个平台。
    "toutiao_app": {
        "name": "今日头条(App扫码)",
        "login_url": "https://www.toutiao.com/",
        "success_cookies": ["sid_tt", "sessionid"],
        "success_url_pattern": r"^https?://(www\.)?toutiao\.com/?($|#|\?)|mp\.toutiao\.com/(dashboard|home|main)",
        "account_platform": "toutiao",
        # 出码路径 = 点 a.login-button:visible(首个实例藏在 SSR 骨架里 is_visible=False,
        # 必须 :visible 限定)→ 弹层右侧"扫码登录"tab 即真码。⚠️ 勿配右下"扫码下载"推广码。
        # ⚠️ 码有效期 ~140s,过期后码区变"点击刷新"提示(wrapper 多出 qrcode-tip 类),
        # qr_refresh_selectors 守门自动点刷新(ttp-modal-mask 拦普通 click,JS click 可绕)。
        "scan_tab_selectors": (
            ('a.login-button:visible',),
        ),
        "qr_refresh_selectors": (
            (
                '[class*="qrcode-wrapper"][class*="qrcode-tip"]',
                "li.tool-item.refresh",
            ),
        ),
    },
    "wechat": {
        "name": "微信公众号",
        "login_url": "https://mp.weixin.qq.com/",
        "success_cookies": ["slave_sid", "slave_user"],
        "success_url_pattern": r"mp\.weixin\.qq\.com/cgi-bin/",
        # 公众号后台登录二维码只能用微信扫,提示语写微信而不是「微信公众号 App」。
        "wechat_scan": True,
    },
}


# ---------------------------------------------------------------------------
# URL 判定工具(2026-09-15 终审:登录页判定只看 path,避免 login.* 域名的成功页被误伤)
# ---------------------------------------------------------------------------
def _url_is_login_page(url: str) -> bool:
    """判断 URL 路径是否为登录/注册页。

    仅判定 path:域名含 login/passport(如 login.peopleweb.com.cn/success)不算登录页,
    否则这类平台的登录后跳转页永远无法通过检测。
    """
    try:
        parsed = urlparse(url)
        path = ((parsed.path or "") + "?" + (parsed.query or "")).lower()
    except Exception:
        path = url.lower()
    return any(s in path for s in ("login", "signin", "signup", "sign_in"))


def _url_matches_success(config: dict[str, Any], url: str) -> bool:
    """URL 是否命中登录后特征页(success_url_pattern 且不在登录页)。"""
    if not url:
        return False
    pattern = config.get("success_url_pattern", "")
    return bool(pattern and re.search(pattern, url) and not _url_is_login_page(url))


def _login_layer_blocks_success(platform: str, config: dict[str, Any], page: Any) -> bool:
    """平台要求确认页面已退出登录层时,检查页面正文是否仍露出登录提示。"""
    if not config.get("require_login_layer_absent"):
        return False
    try:
        from app.services.publish.cookie_session import LOGIN_BODY_MARKERS

        markers = LOGIN_BODY_MARKERS.get(platform, ())
        if not markers:
            return False
        body = page.inner_text("body")
        return any(marker in body for marker in markers)
    except Exception:
        return False


def _cookie_hits(
    config: dict[str, Any], cookies_dict: dict[str, str], min_len: int = 5
) -> list[str]:
    """success_cookies 命中检测(2026-09-16 新增:支持 `前缀*` 通配)。

    带哈希后缀的登录 cookie 名(如 mylogin_session_<hash>),
    旧版精确匹配永远命中不了 → 条目以 `*` 结尾时按前缀匹配。
    min_len=5:非空且长度足够才视为有效会话;min_len=0:仅判断存在(URL 兜底用)。
    """
    hits: list[str] = []
    for target in config["success_cookies"]:
        if target.endswith("*"):
            prefix = target[:-1]
            hits.extend(
                k
                for k in cookies_dict
                if k.startswith(prefix) and len(cookies_dict[k]) > min_len
            )
        elif target in cookies_dict and len(cookies_dict[target]) > min_len:
            hits.append(target)
    return hits


def _cookie_domain_map(raw_cookies: Sequence[Mapping[str, Any]]) -> dict[str, str]:
    """从 CDP/context 的原始 cookie 条目里取 name → domain(缺 domain 的不进映射)。"""
    out: dict[str, str] = {}
    for c in raw_cookies:
        name = str(c.get("name") or "")
        dom = str(c.get("domain") or "").strip()
        if name and dom:
            out[name] = dom
    return out


def _account_platform_of(platform: str) -> str:
    """伪平台(如 toutiao_app)归并到真实账号平台;未配置 account_platform 时原样返回。"""
    # 表值是 `dict[str, Any]`,直接 return 被 mypy 判 `no-any-return` ⇒ 守门 35(blocking)红在**干净
    # HEAD** 上,而这一型的代价不是"少一次检查",是这台机每次提交都被逼 --no-verify、链上 196 项
    # 对每次提交作废(AGENTS §12f/§12e)。
    # 取 `str(...)` 而不是 `cast`:同仓读 Any 边界的既有写法就是这个形状(`agent_engine.py:2232`
    # `str(payload.get("finalResponse", "") or "")`、`agent_deliverables.py:86` `str(diff.get("path") or "")`),
    # 拿别人的正例比自己发明一个稳妥。**本票不改任何判定、不加兜底**:四个调用点的去处都声明
    # `platform: str`(`_collect_platform_relevant` :427 三处、`_save_account_to_db` :1589 一处),
    # 而这张表的 account_platform 现读只有字符串("toutiao"),所以 str() 在这一格是恒等变换。
    # 反面记录一条:我先试过"标注 `account_platform: str = <Any 表达式>`"——在 `--strict` 下那只是把
    # `no-any-return` 换成 `assignment` 报错,红没消,别照着试第二遍。
    return str(PLATFORM_SCAN_CONFIG.get(platform, {}).get("account_platform", platform))


def _platform_cookie_domains(platform: str) -> tuple[str, ...]:
    """该平台 cookie 的域白名单（唯一来源: publish/platform_cookie_domains）。

    扫码登录现在跑在用户内置浏览器的共享默认上下文里，读写 cookie 必须收窄到
    本平台域，否则会把其它站点的登录态一起读出来或清掉。
    """
    from .publish.platform_cookie_domains import PLATFORM_COOKIE_RULES

    rule = PLATFORM_COOKIE_RULES.get(_account_platform_of(platform))
    if rule:
        return tuple(rule.domains)
    # 规则缺失时从登录页域名兜底(仍收窄在本平台);再取不到就返回空元组,
    # 由上下文按 fail-closed 处理 —— 绝不放开成整个共享内置浏览器。
    login_url = str(PLATFORM_SCAN_CONFIG.get(platform, {}).get("login_url") or "")
    try:
        host = (urlparse(login_url).hostname or "").lower()
    except ValueError:
        host = ""
    fallback: list[str] = []
    if host:
        fallback.append(host)
        if host.startswith("www."):
            fallback.append(host[4:])
    return tuple(fallback)


def _collect_platform_relevant(
    platform: str,
    cookies_dict: dict[str, str],
    raw_cookies: Sequence[Mapping[str, Any]],
    config: dict[str, Any],
) -> dict[str, str]:
    """落库前的**唯一**归属收口:域名优先、名称兜底、判不出即丢弃。

    旧写法是一份 5 项 cookie 名子串黑名单,而 `BDUSS`、
    `.CNBlogsCookie`、`APISID` 这些异站 cookie 的名字压根不含这 5 个子串 ——
    2026-09-27 实测到发布账号里因此落进过 533 字段的整浏览器混包。
    平台未在归属表登记时**退到"只保留命中的登录 cookie"**(安全最小集),
    绝不退回旧黑名单:那是把已被证伪的口径再抄一遍。
    """
    try:
        result = filter_platform_cookies(
            platform=platform,
            cookies=cookies_dict,
            domains_by_name=_cookie_domain_map(raw_cookies),
            login_cookie_patterns=config["success_cookies"],
        )
    except ValueError as e:
        logger.error(f"[scan_login] 平台 {platform} 无 cookie 归属规则,只保留命中的登录 cookie:{e}")
        only_login = _cookie_hits(config, cookies_dict, min_len=0)
        return {k: cookies_dict[k] for k in only_login if k in cookies_dict}
    if result.dropped:
        logger.info(
            f"[scan_login] 平台 {platform} 按归属剔除 {len(result.dropped)} 条非本站 cookie"
            f"(保留 {len(result.kept)})"
        )
    return result.kept


def _parse_raw_cookies(raw: str) -> dict[str, str]:
    """解析用户手动粘贴的 Cookie 文本(2026-09-16 新增,系统默认浏览器 + 手动导入模式)。

    背景:用户日常浏览器的登录态受默认 profile / App-Bound Encryption 保护,
    后端无法自动读取(Chrome 136+ 明确禁止),只能由用户从浏览器复制后手动粘贴。
    支持三种常见格式(自动识别):
    1. JSON 对象 {"name": "value", ...} 或数组 [{"name": ..., "value": ...}, ...]
       (浏览器扩展 / DevTools 导出的格式)
    2. Netscape cookies.txt:每行 Tab 分隔(域名的 HttpOnly cookie 也能带上)
    3. 请求头格式:name1=value1; name2=value2(document.cookie / Copy as cURL)
    """
    raw = (raw or "").strip()
    if not raw:
        return {}

    # 1. JSON(对象或数组)
    if raw.startswith("{") or raw.startswith("["):
        try:
            obj = json.loads(raw)
        except Exception:
            obj = None
        if isinstance(obj, dict):
            return {
                str(k): str(v)
                for k, v in obj.items()
                if v is not None and str(v).strip()
            }
        if isinstance(obj, list):
            parsed: dict[str, str] = {}
            for item in obj:
                if isinstance(item, dict) and item.get("name") and item.get("value"):
                    parsed[str(item["name"])] = str(item["value"])
            if parsed:
                return parsed

    # 2. Netscape cookies.txt(Tab 分隔;以 # 开头的注释行跳过,#HttpOnly_ 前缀行剥掉前缀)
    if "\t" in raw:
        parsed = {}
        for line in raw.splitlines():
            line = line.strip()
            if not line:
                continue
            if line.startswith("#HttpOnly_"):
                line = line[len("#HttpOnly_"):]
            elif line.startswith("#"):
                continue
            parts = line.split("\t")
            if len(parts) >= 7 and parts[5].strip() and parts[6].strip():
                parsed[parts[5].strip()] = parts[6].strip()
        if parsed:
            return parsed

    # 3. 请求头格式(分号分隔的 k=v;换行也当分隔符,容忍用户从 DevTools 多行复制)
    parsed = {}
    for piece in raw.replace("\n", ";").split(";"):
        piece = piece.strip()
        if not piece or "=" not in piece:
            continue
        name, _, value = piece.partition("=")
        name, value = name.strip(), value.strip()
        if name and value:
            parsed[name] = value
    return parsed


# ---------------------------------------------------------------------------
# 任务状态
# ---------------------------------------------------------------------------
@dataclass
class ScanTask:
    task_id: str
    user_id: str
    platform: str
    status: str = "pending"  # pending | waiting_scan | scanned | success | failed | timeout | cancelled | expired
    message: str = ""
    # qr=扫码截图通道;form=程序内表单登录(网易号:邮箱密码/手机验证码)。
    login_mode: str = "qr"
    # 2026-09-30 进度阶梯:让前端能显示"走到哪一步",而不是一个不动的转圈。
    # booting 启动浏览器 → opening 打开登录页 → switching 切到扫码 → rendering 等码渲染
    # → ready 码已就绪。前端按值映射文案,后端只给机器可读的值。
    stage: str = "booting"
    # 2026-09-30 会话复用:True=优先复用上一次登录态(命中则免扫码直接成功);
    # False=强制全新扫码(clear_cookies,出码语义)。默认 True 由前端开关下发。
    reuse_session: bool = True
    qr_image_b64: str = ""  # base64 PNG 截图
    qr_image_updated_at: float = 0.0
    cookies: dict[str, str] = field(default_factory=dict)
    all_relevant_cookies: dict[str, str] = field(default_factory=dict)
    account_id: int | None = None  # 关联到的后端账号 id
    created_at: float = field(default_factory=time.time)
    completed_at: float | None = None
    _thread: threading.Thread | None = field(default=None, repr=False)
    _stop_event: threading.Event = field(default_factory=threading.Event, repr=False)
    _context: Any = field(default=None, repr=False)
    _page: Any = field(default=None, repr=False)
    _lock: threading.Lock = field(default_factory=threading.Lock, repr=False)
    # 2026-09-30 网络层码图捕获:qr_capture 配置的平台,page.on("response") 把官方
    # 码数据(token/link/base64)存在这里,与页面同会话 —— 知乎等页面自己轮询 token
    # 的平台必须复用页面 token 生成码,否则用户扫的是"服务端另取的码",页面轮询不知情
    _net_captured: dict[str, str] = field(default_factory=dict, repr=False)
    # 2026-09-30 任务交互通道:扫码后的多步验证(短信验证码等)由 API 端点投递动作,
    # 任务线程在等待循环里消费执行 —— sync Playwright 非线程安全,只许任务线程摸 page
    _interact_q: queue.Queue[tuple[str, str, str | None, str | None]] | None = field(
        default=None, repr=False
    )
    _interact_results: dict[str, dict[str, Any]] = field(default_factory=dict, repr=False)
    # 本次成功登录时的 cookie 快照(内存)，供账号落库拿到真实 account_id 后
    # 把云端登录态从临时键 0 迁移到该账号名下（不序列化、不落盘明文）。
    _session_cookies_snapshot: list[dict[str, Any]] = field(default_factory=list, repr=False)

    def is_terminal(self) -> bool:
        # P2 修复(2026-08-06): 新增 expired 终态
        return self.status in ("success", "failed", "timeout", "cancelled", "expired")

    def snapshot(self) -> dict[str, Any]:
        """返回可序列化的状态(供 API 返回)。"""
        return {
            "task_id": self.task_id,
            "user_id": self.user_id,
            "platform": self.platform,
            "status": self.status,
            "message": self.message,
            "login_mode": self.login_mode,
            "stage": self.stage,
            "has_qr": bool(self.qr_image_b64),
            "qr_updated_at": self.qr_image_updated_at,
            "cookies_count": len(self.all_relevant_cookies),
            "account_id": self.account_id,
            "created_at": self.created_at,
            "completed_at": self.completed_at,
        }


# ---------------------------------------------------------------------------
# 任务交互(2026-09-30):扫码后多步验证(手机号/短信码)的通用出口。
# sync Playwright 非线程安全:API 协程只入队,真正摸 page 的动作在任务线程的
# 等待循环里由 _drain_interactions 执行,结果按关联 id 回填。
# ---------------------------------------------------------------------------
_INTERACT_ACTIONS = ("screenshot", "fill", "click", "text", "drag", "eval", "drag_hold", "drag_move", "drop", "netease_form")

# 按住中的拖拽会话:task_id -> {"x":..,"y":..}(当前鼠标位置,仅任务线程读写)
_DRAG_SESSIONS: dict[str, dict[str, float]] = {}


def _drag_parse(value: str | None) -> tuple[float, float]:
    raw = (value or "0").replace(" ", "")
    parts = [float(x) for x in raw.split(",") if x != ""]
    return (parts[0] if parts else 0.0, parts[1] if len(parts) > 1 else 0.0)


def _netease_login_frame(page: Any) -> Any | None:
    """定位网易号登录 iframe(跨域 dl.reg.163.com)。URL 带随机参数,按表单特征兜底。"""
    for fr in page.frames:
        if fr is page.main_frame:
            continue
        try:
            if "163.com" in (fr.url or ""):
                if fr.locator('input[name="email"]:visible, input[name="phone"]:visible').count() > 0:
                    return fr
        except Exception:  # noqa: BLE001
            continue
    for fr in page.frames:
        if fr is page.main_frame:
            continue
        try:
            if fr.locator('input[name="email"]:visible, input[name="phone"]:visible').count() > 0:
                return fr
        except Exception:  # noqa: BLE001
            continue
    return None


def _click_visible(locator: Any, timeout: int = 1500) -> bool:
    """在匹配到的多个同名节点中点第一个可见的(iframe 里有隐藏模板副本)。"""
    try:
        count = min(locator.count(), 20)
    except Exception:  # noqa: BLE001
        return False
    for i in range(count):
        try:
            item = locator.nth(i)
            if item.is_visible():
                item.click(timeout=timeout)
                return True
        except Exception:  # noqa: BLE001
            continue
    return False


def _netease_click_tab(fr: Any, method: str) -> None:
    """切到网易登录框的邮箱/手机号 tab;已在该 tab 时不重复点。"""
    active_sel = 'input[name="password"]:visible' if method == "email" else 'input[name="phonecode"]:visible'
    try:
        if fr.locator(active_sel).count() > 0:
            return
    except Exception:  # noqa: BLE001
        pass
    label = "邮箱登录" if method == "email" else "手机号登录"
    selectors = [
        "a.tab0:visible" if method == "email" else "a.tab1:visible",
        f'a:has-text("{label}"):visible',
        f'li:has-text("{label}"):visible',
        f'span:has-text("{label}"):visible',
    ]
    for sel in selectors:
        if _click_visible(fr.locator(sel)):
            return
    if _click_visible(fr.get_by_text(label, exact=True)):
        return
    raise RuntimeError(f"找不到{label}入口")


def _netease_read_error(fr: Any) -> str:
    for sel in ("#nerror", ".m-nerror", ".u-error", ".err_msg", ".error"):
        try:
            loc = fr.locator(f"{sel}:visible").first
            if loc.count() > 0:
                text = (loc.inner_text() or "").strip()
                if text:
                    return text[:200]
        except Exception:  # noqa: BLE001
            continue
    return ""


def _netease_form_action(page: Any, raw_value: str | None) -> dict[str, Any]:
    """执行网易号程序内表单登录:邮箱密码或手机验证码。

    只做填表+点击,登录是否成功由任务主循环按 cookies/URL 统一判定并落库,
    与扫码任务共用同一套保存/回池链路。
    """
    try:
        payload = json.loads(raw_value or "{}")
    except Exception:
        return {"ok": False, "error": "登录表单参数格式错误"}
    if not isinstance(payload, dict):
        return {"ok": False, "error": "登录表单参数格式错误"}
    method = str(payload.get("method") or "email")
    action = str(payload.get("action") or "submit")
    fr = _netease_login_frame(page)
    if fr is None:
        return {"ok": False, "error": "网易号登录框尚未加载完成，请稍后重试"}
    try:
        if method == "email":
            _netease_click_tab(fr, "email")
            email = str(payload.get("email") or "").strip()
            password = str(payload.get("password") or "")
            if not email or not password:
                return {"ok": False, "error": "请输入网易邮箱号和密码"}
            fr.locator('input[name="email"]:visible').first.fill(email, timeout=5000)
            fr.locator('input[name="password"]:visible').first.fill(password, timeout=5000)
            try:
                checkbox = fr.locator('#un-login:visible, input[name="un-login"]:visible').first
                if checkbox.count() > 0 and not checkbox.is_checked():
                    checkbox.check(timeout=2000)
            except Exception:  # noqa: BLE001
                pass
            clicked = False
            for sel in ("#dologin:visible", "a.u-loginbtn:visible", "a.u-btn-login:visible"):
                if _click_visible(fr.locator(sel)):
                    clicked = True
                    break
            if not clicked:
                return {"ok": False, "error": "未找到网易号登录按钮"}
            page.wait_for_timeout(1500)
            err = _netease_read_error(fr)
            if err:
                return {"ok": False, "error": err, "message": err}
            return {"ok": True, "message": "已提交邮箱登录，正在确认登录状态…"}

        if method == "phone":
            _netease_click_tab(fr, "phone")
            phone = str(payload.get("phone") or "").strip()
            if not phone:
                return {"ok": False, "error": "请输入手机号"}
            try:
                fr.locator('input[type="tel"]:visible').first.wait_for(state="visible", timeout=3000)
            except Exception:
                return {"ok": False, "error": "手机号登录表单未出现，请稍后重试"}
            # 网易号新版手机表单里手机号输入框的 name 仍是 email(type=tel),按可见 tel 输入框填。
            fr.locator('input[type="tel"]:visible').first.fill(phone, timeout=5000)
            if action == "send_code":
                clicked = False
                for sel in ("a.getsmscode:visible", "a.j-power-btn:visible"):
                    if _click_visible(fr.locator(sel)):
                        clicked = True
                        break
                if not clicked:
                    return {"ok": False, "error": "未找到获取验证码按钮"}
                page.wait_for_timeout(1500)
                err = _netease_read_error(fr)
                if err:
                    return {"ok": False, "error": err, "message": err}
                return {"ok": True, "message": "验证码已发送，请查收手机短信"}
            code = str(payload.get("code") or "").strip()
            if not code:
                return {"ok": False, "error": "请输入短信验证码"}
            fr.locator('input[name="phonecode"]:visible').first.fill(code, timeout=5000)
            clicked = False
            for sel in ("a.u-loginbtn:visible", "#dologin:visible", "a.u-btn-login:visible"):
                if _click_visible(fr.locator(sel)):
                    clicked = True
                    break
            if not clicked:
                return {"ok": False, "error": "未找到网易号登录按钮"}
            page.wait_for_timeout(1500)
            err = _netease_read_error(fr)
            if err:
                return {"ok": False, "error": err, "message": err}
            return {"ok": True, "message": "已提交短信验证码，正在确认登录状态…"}

        return {"ok": False, "error": "不支持的登录方式"}
    except Exception as e:  # noqa: BLE001
        return {
            "ok": False,
            "error": f"网易号登录操作失败: {type(e).__name__}: {str(e)[:160]}",
        }


def _drag_steps(page: Any, sx: float, sy: float, dx: float, dy: float) -> None:
    """缓入缓出分步移动(行为检测友好)。终点 = (sx+dx, sy+dy)。"""
    steps = max(14, min(70, int(abs(dx) / 5) or 14))
    for i in range(1, steps + 1):
        u = i / steps
        e = u * u * (3 - 2 * u)
        wobble = ((i % 4) - 1.5) * 0.7
        page.mouse.move(sx + dx * e, sy + dy * e + wobble)
        delay = 0.005
        if i < steps * 0.2:
            delay += 0.018
        elif i > steps * 0.85:
            delay += 0.01
        time.sleep(delay)
    time.sleep(0.12)


def _resolve_locator(page: Any, selector: str) -> Any:
    """主框架找不到时自动穿透所有 iframe(验证码类组件普遍 iframe 化)。"""
    loc = page.locator(selector).first
    try:
        loc.wait_for(state="attached", timeout=1200)
        return loc
    except Exception:  # noqa: BLE001
        pass
    for fr in page.frames:
        if fr is page.main_frame:
            continue
        try:
            cand = fr.locator(selector).first
            cand.wait_for(state="attached", timeout=800)
            return cand
        except Exception:  # noqa: BLE001
            continue
    raise RuntimeError(f"元素未找到(已穿透全部 iframe): {selector}")


def _drain_interactions(task: ScanTask, page: Any) -> None:
    """消费交互队列。必须由任务线程调用(创建 page 的同一线程)。"""
    q = task._interact_q
    if q is None:
        return
    while True:
        try:
            rid, action, selector, value = q.get_nowait()
        except queue.Empty:
            break
        result: dict[str, Any] = {"id": rid, "ok": False, "url": ""}
        try:
            result["url"] = page.url
            if action == "screenshot":
                shot = page.screenshot(type="png")
                result["screenshot_b64"] = base64.b64encode(shot).decode("ascii")
                result["ok"] = True
            elif action == "fill":
                _resolve_locator(page, selector or "").fill(value or "", timeout=5000)
                result["ok"] = True
            elif action == "click":
                _resolve_locator(page, selector or "").click(timeout=5000)
                result["ok"] = True
            elif action == "text":
                if selector:
                    result["text"] = _resolve_locator(page, selector).inner_text(timeout=5000)
                else:
                    result["text"] = page.title()
                result["ok"] = True
            elif action == "drag":
                # 滑块验证码:value="dx[,dy]"(像素,相对起点中心);selector 为拖动起点(滑块手柄)。
                dx, dy = _drag_parse(value)
                box = _resolve_locator(page, selector or "").bounding_box()
                if not box:
                    raise RuntimeError(f"拖动起点 bounding_box 为空: {selector}")
                sx = box["x"] + box["width"] / 2
                sy = box["y"] + box["height"] / 2
                page.mouse.move(sx, sy)
                page.mouse.down()
                _drag_steps(page, sx, sy, dx, dy)
                page.mouse.up()
                _DRAG_SESSIONS.pop(task.task_id, None)
                result["ok"] = True
                result["drag"] = {"dx": dx, "dy": dy}
            elif action == "drag_hold":
                # 按下并拖到偏移处保持按住(不松开),供调用方截图观察后 drag_move/drop 续接。
                dx, dy = _drag_parse(value)
                box = _resolve_locator(page, selector or "").bounding_box()
                if not box:
                    raise RuntimeError(f"拖动起点 bounding_box 为空: {selector}")
                sx = box["x"] + box["width"] / 2
                sy = box["y"] + box["height"] / 2
                page.mouse.move(sx, sy)
                page.mouse.down()
                _drag_steps(page, sx, sy, dx, dy)
                _DRAG_SESSIONS[task.task_id] = {"x": sx + dx, "y": sy + dy}
                result["ok"] = True
                result["held"] = {"x": sx + dx, "y": sy + dy}
            elif action == "drag_move":
                # 按住状态下继续位移 dx,dy(相对当前位置)。
                pos = _DRAG_SESSIONS.get(task.task_id)
                if not pos:
                    raise RuntimeError("无按住中的拖拽会话(先 drag_hold)")
                dx, dy = _drag_parse(value)
                _drag_steps(page, pos["x"], pos["y"], dx, dy)
                pos["x"] += dx
                pos["y"] += dy
                result["ok"] = True
                result["held"] = dict(pos)
            elif action == "drop":
                # 松开(提交验证)。可选 value 为松开前最后一次微移。
                pos = _DRAG_SESSIONS.get(task.task_id)
                if not pos:
                    raise RuntimeError("无按住中的拖拽会话(先 drag_hold)")
                dx, dy = _drag_parse(value)
                if dx or dy:
                    _drag_steps(page, pos["x"], pos["y"], dx, dy)
                    pos["x"] += dx
                    pos["y"] += dy
                page.mouse.up()
                _DRAG_SESSIONS.pop(task.task_id, None)
                result["ok"] = True
            elif action == "netease_form":
                form_res = _netease_form_action(page, value)
                result["ok"] = bool(form_res.get("ok"))
                result["message"] = str(form_res.get("message") or form_res.get("error") or "")
                if form_res.get("error"):
                    result["error"] = str(form_res["error"])
            elif action == "eval":
                # 页面内执行 JS(返回须可 JSON 序列化)。selector 可选:指定 frame url/name 子串定位目标 iframe。
                js = value or ""
                target_frame = page.main_frame
                if selector:
                    for fr in page.frames:
                        if selector in (fr.url or "") or selector in (fr.name or ""):
                            target_frame = fr
                            break
                result["eval"] = target_frame.evaluate(js)
                result["ok"] = True
            else:
                result["error"] = f"未知 action: {action}(合法集 {_INTERACT_ACTIONS})"
        except Exception as e:  # noqa: BLE001 —— 交互失败原样回传调用方,不打断扫码线程
            result["error"] = f"{type(e).__name__}: {str(e)[:260]}"
        with task._lock:
            task._interact_results[rid] = result


def list_live_scan_tasks() -> list[dict[str, Any]]:
    """列本实例的进行中任务(供操作端定位 task_id;不含页面句柄)。"""
    items: list[dict[str, Any]] = []
    for tid, t in list(_TASK_STORE._local.items()):
        if not t.is_terminal():
            items.append(
                {
                    "task_id": tid,
                    "platform": t.platform,
                    "status": t.status,
                    "message": t.message,
                    "created_at": t.created_at,
                }
            )
    return items


def request_interaction(
    task_id: str,
    action: str,
    selector: str | None = None,
    value: str | None = None,
    wait_seconds: float = 12.0,
) -> dict[str, Any]:
    """向本实例的活任务投递一次页面交互并等结果。

    页面句柄不可序列化也不可跨实例,故只认本地 dict 里的任务;Redis 快照里的
    远端实例任务在此直接报"不在本实例"。
    """
    task = _TASK_STORE._local.get(task_id)
    if task is None:
        return {"ok": False, "error": "任务不在本实例(页面句柄仅实例内可用)"}
    if task.is_terminal():
        return {"ok": False, "error": f"任务已终态: {task.status}"}
    if task._page is None:
        return {"ok": False, "error": "页面句柄未就绪(任务尚未打开页面)"}
    if action not in _INTERACT_ACTIONS:
        return {"ok": False, "error": f"未知 action: {action}(合法集 {_INTERACT_ACTIONS})"}
    if task._interact_q is None:
        task._interact_q = queue.Queue()
    rid = uuid.uuid4().hex[:12]
    task._interact_q.put((rid, action, selector, value))
    deadline = time.time() + wait_seconds
    while time.time() < deadline:
        with task._lock:
            result = task._interact_results.get(rid)
        if result is not None:
            return result
        time.sleep(0.2)
    return {"ok": False, "error": "交互超时:任务线程未在窗口内处理(任务可能已退出等待循环)"}


# ---------------------------------------------------------------------------
# 任务存储(Redis 优先,多实例共享;Redis 不可用时降级为进程内 dict)
# P2 修复(2026-08-06): 原 _TASKS 为进程内 dict,多实例部署下轮询打到其它实例会 404
# ---------------------------------------------------------------------------
try:
    import redis as _redis_sync
except ImportError:
    _redis_sync = None

_TERMINAL_STATUSES = ("success", "failed", "timeout", "cancelled", "expired")

_TASK_TTL_SECONDS = 5 * 60  # 完成后保留 5 分钟
_QR_VALIDITY_SECONDS = 5 * 60  # 二维码有效/轮询超时窗口(与线程内 5 分钟超时一致)
_BIND_VALIDITY_SECONDS = 15 * 60  # 扫码后的绑定/短信阶段宽限(2026-09-30:短信往返+人工输码曾卡死在 5 分钟总限)
_REDIS_KEY_TTL_SECONDS = 10 * 60  # Redis key TTL:覆盖二维码有效期 + 结果保留期


class ScanTaskStore:
    """扫码任务存储。

    - Redis 模式:key=`scan_login:task:{task_id}`,value=任务 JSON(含 base64 截图),TTL=10 分钟。
      任意实例创建的任务,其它实例经同一 Redis 也能查到(解决多实例轮询 404)。
    - 内存模式:Redis 未配置 / 未安装 redis 包 / ping 失败时降级为进程内 dict(与 memory.py 同模式)。
    - 本地 dict 始终保留本实例创建任务的工作副本(含线程句柄/浏览器对象,不可序列化),
      Redis 中仅存可序列化快照。
    """

    KEY_PREFIX = "scan_login:task:"

    def __init__(self) -> None:
        self._local: dict[str, ScanTask] = {}
        self._lock = threading.Lock()
        self._redis: Any = None
        self._use_redis = bool(settings.redis_url) and _redis_sync is not None

    # -- Redis 连接 -------------------------------------------------------
    def _get_redis(self) -> Any:
        """获取同步 Redis 客户端;连接失败时降级为内存模式(与 memory.py 同模式)。"""
        if self._redis is None and self._use_redis:
            try:
                self._redis = _redis_sync.Redis.from_url(
                    settings.redis_url, decode_responses=True,
                    # protocol=2 强制 RESP2:redis-py 8.x 默认 RESP3(HELLO 3 协商),
                    # 老 Redis/Memurai 4.x 不支持会 unknown command HELLO(同 im_bridge)
                    protocol=2,
                    socket_connect_timeout=2,
                )
                self._redis.ping()
                logger.info("[scan_login] Redis 存储已启用")
            except Exception as e:
                logger.warning("[scan_login] Redis 连接失败,降级为内存模式: %s", e, exc_info=True)
                self._use_redis = False
                self._redis = None
        return self._redis

    def _key(self, task_id: str) -> str:
        return f"{self.KEY_PREFIX}{task_id}"

    # -- 本地工作副本(含线程句柄/浏览器对象,不可序列化) ---------------------
    def get_local(self, task_id: str) -> ScanTask | None:
        with self._lock:
            return self._local.get(task_id)

    def put_local(self, task: ScanTask) -> None:
        with self._lock:
            self._local[task.task_id] = task

    def pop_local(self, task_id: str) -> ScanTask | None:
        with self._lock:
            return self._local.pop(task_id, None)


_TASK_STORE = ScanTaskStore()


def _task_to_dict(task: ScanTask) -> dict[str, Any]:
    """把任务序列化为 JSON 可存储字典(不包含线程/浏览器等不可序列化字段)。"""
    return {
        "task_id": task.task_id,
        "user_id": task.user_id,
        "platform": task.platform,
        "status": task.status,
        "message": task.message,
        "login_mode": task.login_mode,
        "stage": task.stage,
        "qr_image_b64": task.qr_image_b64,
        "qr_image_updated_at": task.qr_image_updated_at,
        "cookies": dict(task.cookies),
        "all_relevant_cookies": dict(task.all_relevant_cookies),
        "account_id": task.account_id,
        "created_at": task.created_at,
        "completed_at": task.completed_at,
    }


def _task_from_dict(data: dict[str, Any]) -> ScanTask:
    """从 Redis JSON 恢复只读任务副本(无线程句柄,仅用于查询/状态展示)。"""
    return ScanTask(
        task_id=str(data.get("task_id", "")),
        user_id=str(data.get("user_id", "")),
        platform=str(data.get("platform", "")),
        status=str(data.get("status", "pending")),
        message=str(data.get("message", "")),
        login_mode=str(data.get("login_mode", "qr") or "qr"),
        stage=str(data.get("stage", "booting") or "booting"),
        qr_image_b64=str(data.get("qr_image_b64", "")),
        qr_image_updated_at=float(data.get("qr_image_updated_at", 0.0) or 0.0),
        cookies=dict(data.get("cookies") or {}),
        all_relevant_cookies=dict(data.get("all_relevant_cookies") or {}),
        account_id=data.get("account_id"),
        created_at=float(data.get("created_at", time.time()) or time.time()),
        completed_at=data.get("completed_at"),
    )


def _persist_task(task: ScanTask) -> bool:
    """把任务快照写入 Redis(带 TTL)。Redis 不可用时静默返回 False,降级内存。"""
    redis = _TASK_STORE._get_redis()
    if not redis:
        return False
    try:
        redis.set(
            _TASK_STORE._key(task.task_id),
            json.dumps(_task_to_dict(task), ensure_ascii=False),
            ex=_REDIS_KEY_TTL_SECONDS,
        )
        return True
    except Exception as e:
        logger.warning("[scan_login] 任务持久化失败,降级为内存模式: %s", e, exc_info=True)
        _TASK_STORE._use_redis = False
        _TASK_STORE._redis = None
        return False


def _cleanup_expired_tasks() -> None:
    """清理超时的已完成任务(> 5 分钟)。内存模式手动遍历;Redis 模式靠 TTL + 兜底扫描。"""
    now = time.time()
    # 本地工作副本:只清理本实例已终态且超保留期的任务(不误删运行中线程的任务)
    expired: list[str] = []
    with _TASK_STORE._lock:
        for tid, task in list(_TASK_STORE._local.items()):
            if task.is_terminal() and task.completed_at and now - task.completed_at > _TASK_TTL_SECONDS:
                expired.append(tid)
        for tid in expired:
            _TASK_STORE._local.pop(tid, None)
            logger.info(f"[scan_login] 清理过期任务 {tid}")

    # Redis 模式:P2 修复(2026-08-06) 兜底扫描 `scan_login:task:*`,删除超保留期的终态 key
    # (正常情况下 TTL 会自动过期,这里防 TTL 未设置的孤儿 key)
    redis = _TASK_STORE._get_redis()
    if redis:
        try:
            keys = redis.keys(f"{_TASK_STORE.KEY_PREFIX}*")
            for k in keys:
                raw = redis.get(k)
                if not raw:
                    continue
                try:
                    data = json.loads(raw)
                except Exception:
                    continue
                if (
                    data.get("status") in _TERMINAL_STATUSES
                    and data.get("completed_at")
                    and now - float(data["completed_at"]) > _TASK_TTL_SECONDS
                ):
                    redis.delete(k)
                    logger.info(f"[scan_login] 清理 Redis 过期任务 {k}")
        except Exception as e:
            logger.warning("[scan_login] Redis 清理任务失败: %s", e, exc_info=True)


def get_task(task_id: str) -> ScanTask | None:
    """按 task_id 查询任务:优先本地工作副本,本地无则读 Redis(支持跨实例轮询)。"""
    # 本地工作副本(含线程句柄)优先
    task = _TASK_STORE.get_local(task_id)
    if task is None:
        # 跨实例:从 Redis 读取只读副本
        redis = _TASK_STORE._get_redis()
        if redis:
            try:
                raw = redis.get(_TASK_STORE._key(task_id))
            except Exception as e:
                logger.warning("[scan_login] 读取 Redis 任务失败: %s", e, exc_info=True)
                raw = None
            if raw:
                try:
                    task = _task_from_dict(json.loads(raw))
                except Exception as e:
                    logger.warning("[scan_login] 反序列化任务失败: %s", e, exc_info=True)
                    task = None
        if task is None:
            return None

    # P2 修复(2026-08-06): 超过二维码有效期且未到终态 → 一次性标记 expired,前端轮询得到明确过期状态
    # 2026-09-30: 本实例已有页面句柄(用户已扫码进入绑定/短信阶段)放宽到 _BIND_VALIDITY_SECONDS,
    # 否则短信往返+人工输码会在 5 分钟总限上撞死(实测在「绑定」前 3 秒过期)。
    _validity = _QR_VALIDITY_SECONDS
    if getattr(task, "_page", None) is not None:
        _validity = _BIND_VALIDITY_SECONDS
    if not task.is_terminal() and task.completed_at is None and time.time() - task.created_at > _validity:
        task.status = "expired"
        task.message = "二维码已过期,请重新发起扫码登录"
        task.completed_at = time.time()
        _persist_task(task)
    return task


def list_tasks(user_id: str | None = None) -> list[ScanTask]:
    """列出任务。Redis 模式扫描 `scan_login:task:*` 前缀;内存模式遍历本地 dict。"""
    redis = _TASK_STORE._get_redis()
    if redis:
        tasks: list[ScanTask] = []
        try:
            keys = redis.keys(f"{_TASK_STORE.KEY_PREFIX}*")
            for k in keys:
                raw = redis.get(k)
                if not raw:
                    continue
                try:
                    tasks.append(_task_from_dict(json.loads(raw)))
                except Exception:
                    continue
        except Exception as e:
            logger.warning("[scan_login] 列出 Redis 任务失败: %s", e, exc_info=True)
            return []
        if user_id:
            tasks = [t for t in tasks if t.user_id == user_id]
        return tasks
    with _TASK_STORE._lock:
        tasks = list(_TASK_STORE._local.values())
    if user_id:
        tasks = [t for t in tasks if t.user_id == user_id]
    return tasks


def create_task(
    user_id: str,
    platform: str,
    reuse_session: bool = True,
    account_id: int | None = None,
) -> ScanTask:
    """创建任务:写入本地工作副本 + Redis(带 TTL)。

    `account_id` 非空 = **定点重登**:扫码成功后写回这一行,而不是"该平台第一条"。
    多账号池场景必须带,否则重扫会把同平台别的号覆盖掉。
    """
    if platform not in PLATFORM_SCAN_CONFIG:
        raise ValueError(f"不支持的平台: {platform},可用: {list(PLATFORM_SCAN_CONFIG.keys())}")
    _cfg = PLATFORM_SCAN_CONFIG[platform]
    if _cfg.get("scan_supported") is False:
        raise ValueError(_cfg.get("login_hint") or f"{_cfg.get('name', platform)} 不支持扫码登录")
    task = ScanTask(
        task_id=str(uuid.uuid4()),
        user_id=user_id,
        platform=platform,
        reuse_session=bool(reuse_session),
        account_id=account_id,
        login_mode=str(_cfg.get("login_mode") or "qr"),
    )
    _TASK_STORE.put_local(task)
    _persist_task(task)
    return task


def remove_task(task_id: str) -> None:
    """删除任务:本地 + Redis 同时清理,并触发线程停止。"""
    task = _TASK_STORE.pop_local(task_id)
    redis = _TASK_STORE._get_redis()
    if redis:
        try:
            redis.delete(_TASK_STORE._key(task_id))
        except Exception as e:
            logger.warning("[scan_login] 删除 Redis 任务失败: %s", e, exc_info=True)
    if task:
        task._stop_event.set()


# ---------------------------------------------------------------------------
# Chromium 可执行文件查找(2026-07-30 立,解决 PLAYWRIGHT_BROWSERS_PATH 指向 D 盘但浏览器在 C 盘的问题)
# ---------------------------------------------------------------------------
_chromium_path_cache: str | None | None = None  # 第二层 None=未缓存;str|None=缓存结果


def _find_chromium_executable() -> str | None:
    """查找可用的 Chromium 可执行文件路径(结果按进程缓存:每任务起一枚浏览器,
    磁盘探测不必每次重跑 —— 慢机冷 FS 缓存下这一串 stat 可达几十 ms)。

    唯一实现复用 browser_hub._find_chromium_executable(含系统 Chrome/Edge 兜底):
    本机实测 Playwright 自带内核目录不存在、只有系统 Chrome 时,旧实现返回 None,
    Cookie 保活刷新与扫码登录都会起不来 —— 这正是"体检正常但自动续期实际没跑"的暗坑。
    """
    global _chromium_path_cache
    if _chromium_path_cache is not None:
        return _chromium_path_cache or None

    from app.services.browser_hub import _find_chromium_executable as _find_via_hub
    resolved = _find_via_hub()
    _chromium_path_cache = resolved or ""
    return resolved


# ---------------------------------------------------------------------------
# 头条·微信扫码通道(2026-09-29 新增:纯 HTTP 全链路,不起浏览器)
# ---------------------------------------------------------------------------
_TOUTIAO_WX_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)
# wap_login 是头条 SSO 的服务端微信 OAuth 入口:302 直出 open.weixin.qq.com/
# connect/qrconnect(内含**每次请求都新鲜的 state**,同时 Set-Cookie
# passport_csrf_token_wap_state)。state 无会话绑定校验(fake code 探针实证)。
_TOUTIAO_WAP_LOGIN_URL = (
    "https://www.toutiao.com/passport/auth/wap_login/?aid=24&type=sso"
    "&use_local_host=undefined&scopes=user_info"
    "&next=https%3A%2F%2Fsso.toutiao.com%2Fauth%2Flogin_success%2F"
    "%3Fservice%3Dhttps%253A%252F%252Fwww.toutiao.com%252F"
    "&url_params=&platform_app_id=43&platform="
)
_TOUTIAO_WX_QR_URL = "https://open.weixin.qq.com/connect/qrcode/{uuid}"
_TOUTIAO_WX_LONGPOLL_URL = "https://long.open.weixin.qq.com/connect/l/qrconnect"
_TOUTIAO_WX_CALLBACK_URL = "https://api.snssdk.com/auth/login_success"
# 长轮询 errcode:408 等待扫码 / 404 已扫码待确认 / 405 已确认(wx_code 就绪)
# / 402 码过期 / 403 用户手机端拒绝。
_TOUTIAO_WX_POLL_TIMEOUT = 15.0  # 服务端长轮询 ~25s 才放行,客户端 15s 主动断开
                                  # 重连(uuid 不变),保证取消/超时检查延迟 ≤15s。
# 2026-09-29 根治"qrconnect 页面未找到 uuid"抖动:该失败是瞬时风控/降级页类故障
# (同环境 8/8 轮探针全成功,坏变体无法稳定复现),故出码链路做成自愈式 ——
# 手动跟进重定向(主 client 是 follow_redirects=False,3xx 空响应体必致提取失败)、
# 三策略提取 uuid、整链(wap_login→qrconnect→下载码)带新鲜 state 重试、失败落指纹。
_TOUTIAO_WX_MAX_QR_ATTEMPTS = 3
_TOUTIAO_WX_RETRY_DELAYS = (1.0, 2.0)  # 长度 = MAX_QR_ATTEMPTS - 1


def _wx_extract_uuid(html: str) -> str:
    """qrconnect 页面 uuid 提取:三策略兜底,任一命中即返回,全空返回 ''。

    1) fordevtool 属性(常规页);
    2) /connect/qrcode/{uuid} 图 URL(img src 或 JS 模板);
    3) 任意 uuid= 查询参数(长轮询/确认页 URL 片段)。
    """
    for pat in (
        re.compile(r'fordevtool\s*=\s*"[^"]*uuid=([0-9A-Za-z]+)"'),
        re.compile(r"connect/qrcode/([0-9A-Za-z]{10,})"),
        re.compile(r"[?&;]uuid=([0-9A-Za-z]{10,})"),
    ):
        m = pat.search(html)
        if m:
            return m.group(1)
    return ""


def _wx_resp_fingerprint(resp: Any) -> str:
    """响应指纹(状态/类型/长度/重定向目标/正文头),提取失败时落日志可归因。"""
    headers = getattr(resp, "headers", {})
    text = getattr(resp, "text", "") or ""
    ctype = (headers.get("content-type") or "")[:40]
    snippet = re.sub(r"\s+", " ", text[:200]).strip()
    return (
        f"status={getattr(resp, 'status_code', '?')} ctype={ctype} len={len(text)} "
        f"loc={headers.get('location', '-')[:80]} head={snippet[:140]!r}"
    )


def _wx_absolute_url(base: str, loc: str) -> str:
    """Location → 绝对 URL(httpx 关闭自动重定向后需手动拼接)。"""
    if loc.startswith(("http://", "https://")):
        return loc
    if loc.startswith("//"):
        scheme = base.split("://", 1)[0]
        return f"{scheme}:{loc}"
    if loc.startswith("/"):
        m = re.match(r"[a-z]+://[^/]+", base)
        return f"{m.group(0)}{loc}" if m else loc
    return loc


def _wx_get_following_redirects(client: Any, url: str, max_hops: int = 5) -> Any:
    """GET 并手动跟进重定向(≤max_hops)。主 client 保持 follow_redirects=False
    是为了 wap_login 那一发能抓到 302 Location;qrconnect/图 URL 则必须跟进到底,
    否则拿到 3xx 空响应体,uuid 提取必失败 —— 这正是"未找到 uuid"抖动的成因之一。"""
    r = client.get(url)
    for _ in range(max_hops):
        if r.status_code not in (301, 302, 303, 307, 308):
            return r
        loc = r.headers.get("location", "")
        if not loc:
            return r
        r = client.get(_wx_absolute_url(str(getattr(r, "url", url)), loc))
    return r


def _toutiao_wx_fetch_new_qr_once(client: Any, task: Any) -> tuple[str, str]:
    """单次出码尝试:wap_login → qrconnect → 微信官方码写入任务。

    返回 (state, uuid);任一环节失败抛 RuntimeError(带该环节指纹)。
    """
    r = client.get(_TOUTIAO_WAP_LOGIN_URL)
    loc = r.headers.get("location", "")
    if r.status_code not in (301, 302, 303, 307, 308) or "qrconnect" not in loc:
        raise RuntimeError(f"wap_login 未重定向到 qrconnect({_wx_resp_fingerprint(r)})")
    m = re.search(r"[?&]state=([^&#]+)", loc)
    if not m:
        raise RuntimeError(f"qrconnect URL 缺少 state({_wx_resp_fingerprint(r)})")
    state = m.group(1)
    r2 = _wx_get_following_redirects(client, loc)
    qr_uuid = _wx_extract_uuid(r2.text)
    if not qr_uuid:
        raise RuntimeError(f"qrconnect 页面未找到 uuid(三策略落空;{_wx_resp_fingerprint(r2)})")
    r3 = client.get(_TOUTIAO_WX_QR_URL.format(uuid=qr_uuid))
    ctype = (r3.headers.get("content-type") or "").lower()
    if r3.status_code != 200 or "image" not in ctype:
        raise RuntimeError(f"微信码下载失败(status={r3.status_code}, ctype={ctype})")
    with task._lock:
        task.qr_image_b64 = base64.b64encode(r3.content).decode("ascii")
        task.qr_image_updated_at = time.time()
    # 进度阶梯:纯 HTTP 通道(头条微信码)同样要给出 ready —— 前端靠它把"正在生成"换成码
    task.stage = "ready"
    task.message = "请用微信扫描二维码"
    _persist_task(task)
    return state, qr_uuid


def _toutiao_wx_fetch_new_qr(client: Any, task: Any) -> tuple[str, str]:
    """自愈式出码:整链重试 ≤3 次,每次 wap_login 重发 = 全新 state(与单发语义一致)。

    任次成功即返回;全败抛 RuntimeError(附最后一次指纹),调用方按原样判失败。
    """
    last_detail = ""
    for attempt in range(1, _TOUTIAO_WX_MAX_QR_ATTEMPTS + 1):
        try:
            return _toutiao_wx_fetch_new_qr_once(client, task)
        except RuntimeError as e:
            last_detail = str(e)
            logger.warning(
                f"[scan_login] 任务 {task.task_id} 微信出码第 {attempt}/"
                f"{_TOUTIAO_WX_MAX_QR_ATTEMPTS} 次失败: {last_detail}"
            )
            if attempt < _TOUTIAO_WX_MAX_QR_ATTEMPTS:
                time.sleep(_TOUTIAO_WX_RETRY_DELAYS[attempt - 1])
    raise RuntimeError(f"微信出码连续 {_TOUTIAO_WX_MAX_QR_ATTEMPTS} 次失败;最后指纹: {last_detail}")


def _run_toutiao_wechat_flow(task: ScanTask) -> None:
    """头条微信扫码:wap_login→qrconnect→微信官方码→长轮询→callback 链 cookie 落袋。"""
    config = PLATFORM_SCAN_CONFIG[task.platform]
    logger.info(f"[scan_login] 任务 {task.task_id} 启动(头条微信 HTTP 通道)")
    try:
        import httpx
    except ImportError as e:
        task.status = "failed"
        task.message = f"httpx 未安装:{e}"
        task.completed_at = time.time()
        _persist_task(task)
        return

    task.status = "waiting_scan"
    task.message = "正在获取微信登录二维码..."
    _persist_task(task)

    try:
        with httpx.Client(
            headers={"User-Agent": _TOUTIAO_WX_UA, "Referer": "https://www.toutiao.com/"},
            timeout=30.0,
            follow_redirects=False,
        ) as client:
            state, qr_uuid = _toutiao_wx_fetch_new_qr(client, task)
            task.message = "请用微信扫描二维码登录今日头条"
            _persist_task(task)

            timeout_seconds = 5 * 60
            start_time = time.time()
            while not task._stop_event.is_set():
                # 跨实例取消/过期检测(与通用 Playwright 流同机制)
                _redis = _TASK_STORE._get_redis()
                if _redis:
                    try:
                        _raw = _redis.get(_TASK_STORE._key(task.task_id))
                        if _raw:
                            _remote = json.loads(_raw)
                            _rs = _remote.get("status")
                            if _rs in ("cancelled", "expired"):
                                task.status = _rs
                                task.message = _remote.get("message", "") or (
                                    "用户取消" if _rs == "cancelled"
                                    else "二维码已过期,请重新发起扫码登录"
                                )
                                task.completed_at = time.time()
                                break
                    except Exception:
                        pass

                if time.time() - start_time > timeout_seconds:
                    task.status = "timeout"
                    task.message = f"等待超时(> {timeout_seconds}s)"
                    task.completed_at = time.time()
                    _persist_task(task)
                    break

                # 长轮询微信扫码状态(阻塞 ≤15s)
                try:
                    resp = client.get(
                        _TOUTIAO_WX_LONGPOLL_URL,
                        params={"uuid": qr_uuid},
                        timeout=_TOUTIAO_WX_POLL_TIMEOUT,
                    )
                except Exception:
                    continue  # 客户端超时/网络抖动:uuid 不变直接重连
                err_m = re.search(r"wx_errcode=(\d+)", resp.text)
                code_m = re.search(r"wx_code='([^']*)'", resp.text)
                errcode = err_m.group(1) if err_m else ""
                wx_code = code_m.group(1) if code_m else ""

                if errcode == "405" and wx_code:
                    # 已确认 → 头条 callback 302 链,cookie 全程落同一 jar
                    task.message = "微信已确认,正在获取头条登录状态..."
                    _persist_task(task)
                    cb = client.get(
                        _TOUTIAO_WX_CALLBACK_URL,
                        params={"code": wx_code, "state": state},
                        follow_redirects=True,
                    )
                    cookies_dict: dict[str, str] = {}
                    raw_cookies: list[dict[str, str]] = []
                    for c in client.cookies.jar:
                        dom = c.domain or ""
                        if not c.name or not c.value:
                            continue
                        if "toutiao" not in dom and "snssdk" not in dom:
                            continue
                        cookies_dict[c.name] = c.value
                        raw_cookies.append(
                            {"name": c.name, "value": c.value, "domain": dom, "path": c.path or "/"}
                        )
                    matched = _cookie_hits(config, cookies_dict)
                    if matched:
                        task.cookies = {k: cookies_dict[k] for k in matched}
                        task.all_relevant_cookies = _collect_platform_relevant(
                            _account_platform_of(task.platform), cookies_dict, raw_cookies, config
                        )
                        task.status = "success"
                        task.message = f"登录成功,获取到 {len(task.all_relevant_cookies)} 个 cookies"
                        task.completed_at = time.time()
                        _schedule_account_save(task)
                        _persist_task(task)
                        logger.info(f"[scan_login] 任务 {task.task_id} 微信扫码成功: {matched}")
                        break
                    # 回跳完成但没拿到登录 cookie(微信未绑定头条账号/风控拦截)
                    final_url = str(cb.url)
                    if "need_bind_mobile" in final_url:
                        # 2026-09-29 真机实证:头条 callback 302 到
                        # wap_bind_mobile_index?auth_err=2001:need_bind_mobile(带 profile_key)。
                        # 注意口径:这是"该微信在头条**网页端**首次登录"的强制手机号验证,
                        # 与 App 内是否绑定过微信无关(App 绑定走移动端 openid,网页扫码是
                        # 网页应用 openid,头条不据此放行)——App 已绑微信的用户也会命中。
                        task.status = "failed"
                        task.message = (
                            "头条要求该微信先完成一次网页端手机号验证(与 App 内是否绑定微信无关:"
                            "App 绑定的是移动端身份,网页扫码是网页端身份,头条不互通)。"
                            "推荐改选「今日头条(App扫码)」通道,用头条 App 扫码即全自动登录;"
                            "另请确认扫码的微信就是 App 内绑定的那个微信"
                        )
                        task.completed_at = time.time()
                        _persist_task(task)
                        logger.warning(f"[scan_login] 任务 {task.task_id} 头条要求先绑手机号(need_bind_mobile)")
                        break
                    err_hint = final_url.split("error=")[-1].split("&")[0][:80] if "error=" in final_url else ""
                    task.status = "failed"
                    task.message = "微信确认完成但未获取到头条登录 cookie" + (f"(error:{err_hint})" if err_hint else "")
                    task.completed_at = time.time()
                    _persist_task(task)
                    logger.warning(f"[scan_login] 任务 {task.task_id} callback 未命中: final={final_url[:200]}")
                    break

                if errcode == "404":
                    if task.status != "scanned":
                        task.status = "scanned"
                        task.message = "已扫码,请在手机上确认登录"
                        _persist_task(task)
                    continue

                if errcode in ("402", "403"):
                    # 码过期 / 用户手机端拒绝:重走一遍出全新码(与旧截图流"刷新"等价)
                    logger.info(f"[scan_login] 任务 {task.task_id} 微信码 errcode={errcode},刷新重出")
                    state, qr_uuid = _toutiao_wx_fetch_new_qr(client, task)
                    task.status = "waiting_scan"
                    task.message = "二维码已刷新,请重新扫码"
                    _persist_task(task)
                    continue
                # 408 / 其它:继续等

    except Exception as e:
        logger.exception(f"[scan_login] 任务 {task.task_id} 微信通道异常")
        if not task.is_terminal():
            task.status = "failed"
            task.message = f"微信扫码异常:{type(e).__name__}: {str(e)[:200]}"
            task.completed_at = time.time()
            _persist_task(task)


# 连接类故障指纹(2026-09-30):站点宕机 / DNS 失败 / 地址不可达 / 断网 / 超时。
_NET_UNREACHABLE_RE = re.compile(
    r"ERR_CONNECTION|ERR_NAME_NOT_RESOLVED|ERR_ADDRESS_UNREACHABLE"
    r"|ERR_INTERNET_DISCONNECTED|ERR_TIMED_OUT|TimeoutError"
)

# 资源拦截的第三方统计/广告域名指纹(2026-09-30)。只收窄到"对出码零贡献且业界公认
# 是埋点"的域,不放大到任何含 track/stat/ad 的宽泛子串 —— 宽泛子串会误杀
# （如 stat Being 出现在正常静态资源路径里）。命中即 abort,判不了就放行。
_TRACKER_URL_NEEDLES: tuple[str, ...] = (
    "hm.baidu.com",
    "google-analytics.com",
    "googletagmanager.com",
    "doubleclick.net",
    "googlesyndication.com",
    "cnzz.com",
    "umeng.com",
    "clarity.ms",
    "scorecardresearch.com",
)


def _should_trim_request(resource_type: str, url: str) -> bool:
    """判一个请求是否该拦(2026-09-30 资源减负)。抽成纯函数以便单测钉住判据:
    媒体/字体与第三方埋点拦,**图片绝不能拦**(码本身就是图),接口类一律放行。
    """
    if resource_type in ("media", "font"):
        return True
    return any(needle in (url or "") for needle in _TRACKER_URL_NEEDLES)


def _login_page_open_failure_message(exc: BaseException) -> str:
    """把"打不开登录页"的异常转成用户可读文案。

    立因(2026-09-30 用户要求):人民网登录域对本机网络完全不可达(站点级故障),
    而界面把 `Page.goto: net::ERR_CONNECTION_CLOSED ...` 原样抛给用户 —— 用户
    无从分辨"平台坏了"和"我们坏了",只能来报"程序不好使"。这一类必须明说
    平台侧问题。oschina 旧登录路径废弃 + WAF 挂起到超时同属这一族。
    非连接类(选择器/脚本/渲染异常)保留类型名与原文 —— 那才是我们该修的,
    把它也糊成"平台故障"就是替自己的缺陷遮责。
    """
    raw = f"{type(exc).__name__}: {str(exc)[:200]}"
    if _NET_UNREACHABLE_RE.search(raw):
        return (
            "该平台登录页当前无法访问(平台侧故障或网络受限),非本系统问题,"
            "请稍后重试;若持续不可用请到该平台官网确认登录入口是否变更。"
        )
    return f"打开登录页失败:{raw}"


# ---------------------------------------------------------------------------
# 后台扫码登录任务
# ---------------------------------------------------------------------------
def _platform_profile_dir(platform: str) -> Path:
    """常驻登录档的 user_data_dir(2026-09-30 会话复用票):每平台一份,放在 ai-service
    的 data/ 下(已被 .gitignore 覆盖)。承载上一次扫码的登录态 —— 复用档靠它在
    goto 一回来就能探到 success cookies,整个扫码环节直接跳过;强制新扫码档同样用
    它(拿到 HTTP 缓存),只是登录态被 clear_cookies 抹掉。env SCAN_LOGIN_PROFILE_DIR
    可整体改存放位置。平台名做文件名净化。
    """
    base = os.environ.get("SCAN_LOGIN_PROFILE_DIR")
    root = Path(base) if base else Path(__file__).resolve().parents[2] / "data" / "scan-profiles"
    safe = re.sub(r"[^A-Za-z0-9_-]", "_", platform)[:64] or "default"
    return root / safe


def _session_store_path(platform: str) -> Path:
    """登录态快照的盘边 JSON(与 profile 同目录,gitignored)。"""
    return _platform_profile_dir(platform) / "session-cookies.json"


def _save_session_cookies(
    platform: str, context: Any, *, task: ScanTask | None = None
) -> None:
    """把当前登录态(cookie 全集)显式写到盘边 JSON + 云端账号存档(2026-09-30 会话复用票)。

    为什么不指望 Chromium 自己落盘:**实测** add_cookies/浏览期 cookie 在
    context.close() 后并不保证刷进 user_data_dir —— Chromium 的 cookie 提交是惰性的
    (定时批量 commit,提前关进程就丢),本机最小复现:种 1 枚 cookie → close → 重开
    = 0 枚。storage_state() 读的是内存 jar,显式写文件 + 下次任务 add_cookies 原样
    回种,才是确定性的。tmp+replace 保证半截文件不会被读到。

    落盘内容经 credentials_crypto.encrypt 加密(AES-256-GCM,与账号凭据同一把密钥):
    cookie 是能直接冒用身份的凭据,明文落盘不符合本仓凭据卫生口径。

    云端存档:任务带 user_id 时，同一份快照同时写入 ``publish_login_profiles``
    （按 用户+平台+账号 归属加密上云），换机/清 data 目录也不丢；本地文件只作
    快速缓存/断网回落。
    """
    try:
        state = context.storage_state()
        cookies = state.get("cookies") or []
        if not cookies:
            return
        from .publish.credentials_crypto import encrypt

        if task is not None:
            task._session_cookies_snapshot = cookies
            if getattr(task, "user_id", ""):
                try:
                    from .publish.login_profile_store import save_cookies_sync

                    saved = save_cookies_sync(
                        str(task.user_id),
                        _account_platform_of(platform),
                        int(task.account_id) if task.account_id is not None else 0,
                        cookies,
                    )
                    if saved:
                        logger.info(
                            f"[scan_login] 登录态已写入云端账号存档: platform={platform} "
                            f"account_id={task.account_id or '-'} ({len(cookies)} 枚 cookie)"
                        )
                except Exception as cloud_err:  # noqa: BLE001 — 云端失败不拦本地快照/任务
                    logger.info(f"[scan_login] 云端登录态保存跳过(不影响任务): {cloud_err}")

        enc = encrypt({"cookies": cookies})
        path = _session_store_path(platform)
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(".json.tmp")
        tmp.write_text(enc, encoding="utf-8")
        tmp.replace(path)
        logger.info(f"[scan_login] 登录态快照已保存(密文): {path.name}({len(cookies)} 枚 cookie)")
    except Exception as e:  # noqa: BLE001 — 快照失败绝不影响任务本身
        logger.info(f"[scan_login] 会话快照保存失败(不影响任务): {e}")


def _restore_session_cookies(
    platform: str, context: Any, *, task: ScanTask | None = None
) -> int:
    """把上一次成功登录的 cookie 快照回种进当前 context。返回回种枚数(仅日志用)。

    有任务上下文时优先读云端账号存档；定点重登(account_id 已知)在云端没有
    该账号快照时直接按全新扫码继续，不拿同平台共享本地档顶替，避免串号。
    云端存储不可用或无任务上下文时保留原有本地快照回落。
    """
    if task is not None and getattr(task, "user_id", ""):
        try:
            from .publish.login_profile_store import load_cookies_sync

            cloud_account_id = int(task.account_id) if task.account_id is not None else None
            cloud_cookies = load_cookies_sync(
                str(task.user_id), _account_platform_of(platform), cloud_account_id
            )
            if cloud_cookies:
                context.add_cookies(cloud_cookies)
                logger.info(f"[scan_login] 已回种云端账号登录态: {len(cloud_cookies)} 枚 cookie")
                return len(cloud_cookies)
            if cloud_cookies is not None and cloud_account_id is not None:
                logger.info(
                    "[scan_login] 云端无该账号登录态，按全新扫码继续(不回落到同平台共享本地档)"
                )
                return 0
            if cloud_cookies is None:
                logger.info("[scan_login] 云端登录态存档不可用，回落本地会话快照")
        except Exception as cloud_err:  # noqa: BLE001 — 云端异常回落本地，不拦扫码
            logger.info(f"[scan_login] 云端登录态读取异常(回落本地): {cloud_err}")
    try:
        path = _session_store_path(platform)
        if not path.exists():
            return 0
        from .publish.credentials_crypto import decrypt

        data = decrypt(path.read_text(encoding="utf-8").strip())
        cookies = data.get("cookies") if isinstance(data, dict) else None
        if not isinstance(cookies, list) or not cookies:
            return 0
        context.add_cookies(cookies)
        logger.info(f"[scan_login] 已回种上次登录态: {len(cookies)} 枚 cookie")
        return len(cookies)
    except Exception as e:  # noqa: BLE001 — 解不开(明文旧格式/密钥轮换/损坏)一律按无登录态继续
        logger.info(f"[scan_login] 会话快照恢复失败(按无登录态继续): {e}")
        return 0


class _BrowserLease:
    """常规档与常驻档的统一清理口:常驻档没有独立 browser 对象(context.close() 即关)。"""

    def __init__(self, context: Any, browser: Any = None) -> None:
        self.context = context
        self._browser = browser

    def close(self) -> None:
        with contextlib.suppress(Exception):
            self.context.close()
        if self._browser is not None:
            with contextlib.suppress(Exception):
                self._browser.close()


_LAUNCH_ARGS = [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-dev-shm-usage",
    "--disable-gpu",
    "--disable-blink-features=AutomationControlled",  # 反检测
]

_CTX_KWARGS: dict[str, Any] = {
    "viewport": {"width": 1280, "height": 800},
    "locale": "zh-CN",
    "timezone_id": "Asia/Shanghai",
    "user_agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
}


def _open_browser_and_lease(p: Any, platform: str, chromium_path: str | None = None) -> _BrowserLease:
    """开一个**无头**受控浏览器用于扫码/表单登录（不弹任何窗口）。

    2026-12-29 铁律修正（彻底修掉“扫码登录弹出独立浏览器窗口”）：
    12-24 之后这里改走智汇AI内置浏览器的 CDP new_page，但内置浏览器是停靠层 WebView2，
    CDP 直接新建的 page target 停靠层不认，桌面上就冒出独立浏览器窗口 —— 违反
    「禁止任何独立浏览器窗口」铁律（2026-12-20 立）。现在改为拉起一个无头 Chromium
    （优先本机 Chrome --headless，无窗口、不进任务栏），二维码由后端截图给前端对话框
    展示，用户扫码即可；登录态仍由 _restore_session_cookies / _save_session_cookies
    读写，全程不碰桌面端内置浏览器的窗口与标签。
    chromium_path 参数保留仅为兼容旧调用点。
    """
    from app.services.publish.anti_risk.browser_factory import resolve_headless_browser_executable

    exe = (chromium_path or "").strip() or resolve_headless_browser_executable()
    launch_kwargs: dict[str, Any] = {"headless": True, "args": _LAUNCH_ARGS}
    if exe:
        launch_kwargs["executable_path"] = exe
    browser = p.chromium.launch(**launch_kwargs)
    context = browser.new_context(**_CTX_KWARGS)
    logger.info(
        "[scan_login] 使用无头 Chromium 出码(不弹窗): platform=%s exe=%s",
        platform, exe or "playwright-default",
    )
    return _BrowserLease(context, browser)


def _wait_for_form_login_frame(page: Any, timeout_s: float = 10.0) -> bool:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        if _netease_login_frame(page) is not None:
            return True
        page.wait_for_timeout(200)
    return False


def _finalize_form_login_success(
    task: ScanTask,
    config: dict[str, Any],
    context: Any,
    cookies: list[dict[str, Any]],
    cookies_dict: dict[str, str],
    matched: list[str],
) -> None:
    """表单登录成功后的统一落库/快照/回池(与扫码通道同一出口)。"""
    task.cookies = {k: v for k, v in cookies_dict.items() if k in matched}
    task.all_relevant_cookies = _collect_platform_relevant(
        _account_platform_of(task.platform), cookies_dict, cookies, config
    )
    task.status = "success"
    task.message = f"登录成功,获取到 {len(task.all_relevant_cookies)} 个 cookies"
    task.completed_at = time.time()
    _save_session_cookies(task.platform, context, task=task)
    _schedule_account_save(task)
    _persist_task(task)


def _run_form_login_after_open(
    task: ScanTask,
    config: dict[str, Any],
    context: Any,
    page: Any,
    lease: _BrowserLease,
) -> None:
    """网易号程序内表单登录:打开页面后保持浏览器,等前端投递账号密码/短信验证码。"""
    try:
        if not _wait_for_form_login_frame(page):
            task.status = "failed"
            task.message = f"{config['name']}登录页加载超时，请稍后重试"
            task.completed_at = time.time()
            _persist_task(task)
            return
        task.status = "waiting_input"
        task.stage = "ready"
        task.message = f"请在登录窗口填写 {config['name']} 的邮箱密码或手机验证码"
        _persist_task(task)
        logger.info(f"[scan_login] 任务 {task.task_id} 进入表单登录等待状态")

        timeout_seconds = 10 * 60
        start_time = time.time()
        while not task._stop_event.is_set():
            _drain_interactions(task, page)
            _redis = _TASK_STORE._get_redis()
            if _redis:
                try:
                    _raw = _redis.get(_TASK_STORE._key(task.task_id))
                    if _raw:
                        _remote = json.loads(_raw)
                        _rs = _remote.get("status")
                        if _rs in ("cancelled", "expired"):
                            task.status = _rs
                            task.message = _remote.get("message", "") or (
                                "用户取消" if _rs == "cancelled" else "登录已过期,请重新发起"
                            )
                            task.completed_at = time.time()
                            logger.info(f"[scan_login] 任务 {task.task_id} 检测到远端终态: {_rs}")
                            break
                except Exception:
                    pass
            if time.time() - start_time > timeout_seconds:
                task.status = "timeout"
                task.message = f"等待登录超时(> {timeout_seconds}s)"
                task.completed_at = time.time()
                _persist_task(task)
                break

            cookies = context.cookies()
            cookies_dict = {c["name"]: c["value"] for c in cookies if c.get("value")}
            matched = _cookie_hits(config, cookies_dict)
            if matched:
                logger.info(f"[scan_login] 任务 {task.task_id} 表单登录命中 cookie: {matched[0]}")
                _finalize_form_login_success(task, config, context, cookies, cookies_dict, matched)
                break
            if _url_matches_success(config, page.url):
                present = _cookie_hits(config, cookies_dict, min_len=0) if cookies_dict else []
                if present:
                    logger.info(f"[scan_login] 任务 {task.task_id} 表单登录 URL 跳转成功: {page.url}")
                    _finalize_form_login_success(task, config, context, cookies, cookies_dict, present)
                    break
            page.wait_for_timeout(400)
    except Exception as e:  # noqa: BLE001
        logger.exception(f"[scan_login] 任务 {task.task_id} 表单登录异常")
        task.status = "failed"
        task.message = f"登录异常:{type(e).__name__}:{str(e)[:200]}"
        task.completed_at = time.time()
        _persist_task(task)
    finally:
        lease.close()


def _session_reuse_enabled(task: ScanTask, config: dict[str, Any]) -> bool:
    """2026-12-29:扫码登录已改无头 Chromium 独立上下文（cookie 只来自账号旧快照的补种），
    旧快照里往往仍带着同名 success cookie，按“名字命中+首页 URL”会被误判成已登录
    （掘金实测：假复用→翻 healthy→下一轮体检立刻又判过期；头条/视频号亦为旧快照补种）。
    扫描流程不再走旧 cookie 复用捷径，一律真实出码扫码；参数保留兼容旧调用。"""
    return False


def _run_scan_task(task: ScanTask) -> None:
    """在后台线程中执行扫码登录流程。"""
    config = PLATFORM_SCAN_CONFIG[task.platform]
    # 2026-09-29:配置了 http_flow 的平台走纯 HTTP 专用通道(不起浏览器),
    # 目前仅 toutiao_wechat 一种。
    if config.get("http_flow") == "toutiao_wechat":
        return _run_toutiao_wechat_flow(task)
    logger.info(f"[scan_login] 任务 {task.task_id} 启动: platform={task.platform}, user_id={task.user_id}")

    try:
        from playwright.sync_api import sync_playwright
    except ImportError as e:
        task.status = "failed"
        task.message = f"Playwright 未安装:{e}"
        task.completed_at = time.time()
        logger.error(f"[scan_login] Playwright 缺失:{e}")
        _persist_task(task)  # P2 修复(2026-08-06): 终态同步到 Redis
        return

    lease: _BrowserLease | None = None
    try:
        with sync_playwright() as p:
            # 2026-12-24:统一连接项目自有浏览器(智汇AI内置浏览器),不再查找或启动内部 Chromium。
            logger.info("[scan_login] 使用项目自有浏览器(智汇AI内置浏览器)执行扫码登录")
            # 2026-09-30 会话复用票:登录态唯一可信来源是盘边 JSON 快照(见
            # _save_session_cookies 的注释 —— Chromium 自身落盘惰性,不可依赖)。
            # 两档统一先清空 context cookie,再按档回种:复用档回种上次登录态;
            # 强制新扫码档不回种(等价 clear_cookies),保证出全新二维码。
            lease = _open_browser_and_lease(p, task.platform)
            context = lease.context
            with contextlib.suppress(Exception):
                context.clear_cookies()
            if _session_reuse_enabled(task, config):
                _restore_session_cookies(task.platform, context, task=task)

            # 2026-09-30 四次提速(资源减负):登录页外链的视频/音频/字体/第三方埋点
            # 对"出码"零贡献,却和码接口抢同一台机器的带宽与 CPU(实测本机 CPU 饱和时
            # 同一平台从 1.2s 涨到 7s —— 慢机上省下的绝对时间最多)。
            # 拦截面刻意收窄:图片绝不能拦(码本身就是图),xhr/fetch/document/script
            # 一律放行(登录层与码接口都靠它们),websocket 不经此路但同样不影响。
            def _route_trim(route: Any) -> None:
                try:
                    req = route.request
                    if _should_trim_request(req.resource_type or "", req.url or ""):
                        route.abort()
                        return
                except Exception:  # noqa: BLE001 — 判不了类型就放行,绝不能把页面拦死
                    pass
                route.continue_()

            try:
                # 开关(2026-09-30 A/B 实测用):路由拦截在 sync API 下每请求一次
                # 用户线程往返,重站(抖音数百请求)可能得不偿失。默认开,可用
                # SCAN_LOGIN_RESOURCE_TRIM=0 关掉回退全量加载。
                if os.environ.get("SCAN_LOGIN_RESOURCE_TRIM", "1") not in ("0", "false", "False"):
                    context.route("**/*", _route_trim)
            except Exception:  # noqa: BLE001 — 拦截不可用只回退到"全量加载",不拦任务
                logger.info("[scan_login] 资源拦截不可用,按全量加载继续")

            task._context = context

            page = context.new_page()
            task._page = page

            # 2026-09-30 网络层码图捕获(qr_capture 平台):监听页面自己的码接口响应,
            # 存 task._net_captured。知乎的码 canvas 画入跨域图被污染无法直接提取,
            # 但其 token 接口响应里有 link 字段 —— 用页面同一 token 重绘码,
            # 扫码后页面轮询能感知登录,success_cookies 检测链路不受影响。
            capture_cfg = config.get("qr_capture")
            if capture_cfg:

                def _on_response(resp: Any, _cfg: dict[str, Any] = capture_cfg) -> None:
                    try:
                        if _cfg["url_substring"] in resp.url:
                            data = resp.json()
                            for key_path in _cfg.get("field_paths", []):
                                node: Any = data
                                for part in key_path.split("."):
                                    if not isinstance(node, dict):
                                        node = None
                                        break
                                    node = node.get(part)
                                if node:
                                    with task._lock:
                                        task._net_captured[_cfg["store_key"]] = str(node)
                                    return
                    except Exception:  # noqa: BLE001 — 非 JSON/已消费响应忽略
                        pass

                page.on("response", _on_response)

            # 1. 打开登录页
            task.status = "waiting_scan"
            task.stage = "opening"
            task.message = f"正在打开 {config['name']} 登录页..."
            logger.info(f"[scan_login] 打开 {config['login_url']}")
            _persist_task(task)  # P2 修复(2026-08-06): 状态变更同步到 Redis
            try:
                # 2026-09-30 四次提速:goto 从 domcontentloaded 提前到 commit。
                # 下一句 _wait_for_page_ready 本来就在以 150ms 轮询"码载体/登录层痕迹",
                # HTML 解析完成的信号是重复的 —— commit 一到就开轮询,首字节慢的站点
                # (微博/搜狐这类大 HTML)省下的是解析期整段。连接类故障在 commit 前就会抛,
                # 故障语义不变。
                page.goto(config["login_url"], wait_until="commit", timeout=30000)
            except Exception as e:
                task.status = "failed"
                task.message = _login_page_open_failure_message(e)
                task.completed_at = time.time()
                _persist_task(task)  # P2 修复(2026-08-06): 终态同步到 Redis
                return

            # 2026-09-30 会话复用(用户拍板):goto 一回来就探测已有登录态 —— 常驻档里
            # 上一次扫码种下的 success cookies 若仍有效,此刻就在 context.cookies() 里,
            # 一次读取(~10ms)即可判定,命中则走与扫码成功**完全相同**的保存链路
            # (collect → schedule_account_save → persist),整个扫码环节直接跳过。
            # 未命中(首次登录/已过期/强制新扫码)连一次额外等待都没有,原 QR 流程照走。
            # require_url_match 平台(people 等用通用会话 cookie 的)沿用循环里同一条
            # 复合判据:cookie 命中还须 URL 匹配,防登录页即存在的会话 cookie 误报。
            if _session_reuse_enabled(task, config):
                try:
                    _reuse_cookies = context.cookies()
                    _reuse_dict = {c["name"]: c["value"] for c in _reuse_cookies if c.get("value")}
                    _reuse_login_blocked = _login_layer_blocks_success(task.platform, config, page)
                    _reuse_matched = [
                        t
                        for t in _cookie_hits(config, _reuse_dict)
                        if (_url_matches_success(config, page.url) or not config.get("require_url_match"))
                        and not _reuse_login_blocked
                    ]
                except Exception:  # noqa: BLE001 — 探测失败绝不影响主流程
                    _reuse_matched = []
                if _reuse_matched:
                    logger.info(
                        f"[scan_login] 任务 {task.task_id} 检测到已有登录状态,直接复用(免扫码): {_reuse_matched[0]}"
                    )
                    task.cookies = {k: v for k, v in _reuse_dict.items() if k in _reuse_matched}
                    task.all_relevant_cookies = _collect_platform_relevant(
                        _account_platform_of(task.platform), _reuse_dict, _reuse_cookies, config
                    )
                    task.status = "success"
                    task.message = "检测到该平台已有登录状态,已直接复用(未出码)"
                    task.completed_at = time.time()
                    with contextlib.suppress(Exception):
                        _update_qr_screenshot(task, page)
                    # 站点在 goto 期间可能已刷新 cookie:按最新 jar 重写快照
                    _save_session_cookies(task.platform, context, task=task)
                    _schedule_account_save(task)
                    _persist_task(task)
                    lease.close()
                    return

            # 2026-12-23:网易号等表单登录平台不走截图扫码,打开登录页后等前端投递表单。
            if config.get("login_mode") == "form":
                _run_form_login_after_open(task, config, context, page, lease)
                return

            _qr_wait_sels = _qr_ready_selectors(config)
            # 2026-09-30 三次提速:goto 之后的 `wait_for_timeout(3000)` 是第三块大固定等待。
            # 它原本的用途是"等页面渲染出登录入口",但实测各平台渲染完的时刻差得很远
            # (头条 3.8s、掘金 1.5s、小红书 <1.5s),固定 3s 对谁都既不够也不快。
            # 现在改成"等任一码载体或登录层痕迹出现,上限 3s"(一出现立刻往下走),
            # 等满的情况与旧行为等价 —— 纯赚不亏。
            _pre_wait_sels = (*_qr_wait_sels, '[class*="login"]', '[id*="login"]', '[class*="mask"]')
            _wait_for_page_ready(page, _pre_wait_sels, timeout_s=3.0, poll_ms=150)

            # 2. 尝试切换到扫码登录 tab(2026-09-29:平台可用 scan_tab_selectors 前置
            #    自己的入口;每项可以是选择器串,也可以是"顺序点击计划"(元组/列表:
            #    逐步有则点、无则跳,如企鹅号 点 QQ登录 tab → 点协议层"同意",
            #    搜狐号 点"登录"弹层 → 点"其他方式"微信圆标)。通用文案清单作兜底。
            #    点击跨页兜底:sohu 登录层极少数情况开新窗,主页找不到就到上下文
            #    其它页(新→旧)找同选择器点掉。
            # 2026-09-30 提速:计划的第一项就是"登录入口"选择器,先等它渲染出来再点,
            # 点完立刻等码渲染 —— 省掉原本雷打不动的 3s(点击前)+ 1.5s(点击后)。
            scan_plans: list[Any] = [
                *config.get("scan_tab_selectors", ()),
                'text=扫码登录',
                'text=二维码登录',
                'text=手机扫码登录',
                'text=微信扫码',
                'text=App 扫码',
                'a:has-text("扫码")',
                'a:has-text("二维码")',
                'div:has-text("扫码")',
                'div:has-text("二维码")',
                '[class*="scan"]',
                '[class*="qrcode-tab"]',
            ]
            _first_plan = scan_plans[0] if scan_plans else None
            _is_configured_entry = bool(config.get("scan_tab_selectors"))
            _entry_sels = (
                tuple(str(s) for s in _first_plan)
                if isinstance(_first_plan, (list, tuple))
                else ((str(_first_plan),) if _first_plan else ())
            )
            _qr_wait_sels = _qr_ready_selectors(config)
            task.stage = "switching"
            task.message = f"正在切换到 {config['name']} 扫码…"
            _persist_task(task)

            def _log_click(clicked: list[str]) -> None:
                logger.info(f"[scan_login] 切换扫码: {clicked}")

            # 有些平台(抖音实测)打开首页后会**自己**弹出登录/扫码层,只是慢:
            # 实测 2.9s 骨架就绪 → 7.7s 出现登录层 → 8.3s 码容器 180x180。
            # 这种页面上任何"先点入口"的动作都是纯亏:既花掉点击预算,又可能把页自己
            # 弹好的层点掉。判据:页面里已经有"登录层痕迹"(登录类容器 / canvas / 大位图)。
            _auto_layer_sels = (
                '[class*="login"]',
                '[class*="Login"]',
                '[id*="login"]',
                '[class*="mask"]',
                'canvas',
            )

            def _auto_layer_started() -> bool:
                return _ready_probe(page, _auto_layer_sels, min_side=80)

            # 2026-09-30 二次提速(用户实测"最快的开源中国还要十几秒"):
            # 旧写法在点入口之前无条件 sleep(配了点名入口 4s 探测 + 1.2s 兜底 / 没配则固定
            # 1.2s),点完还要再固定等一轮 —— 于是**所有平台**的 switching 阶段都被钉在
            # 3.5~8s,而实测入口最早 1.5s 就可点。现在分段各有上限、命中即走:
            #   ① 码已在页面上 → 跳过入口(掘金/知乎/B站/快手/小红书/CSDN/微实测全命中)
            #   ② 简短预算内试配置的入口选择器(探针实锤过的那几个,最准最省)
            #   ③ 页面自己弹层 → 不再点任何东西,专心等码(抖音/搜狐实测是这一型)
            #   ④ 都不成立 → 回到通用文案清单,按原语义点入口
            _qr_already_there = (
                False
                if config.get("force_entry_click")
                else _ready_probe(page, _qr_wait_sels)
            )
            _auto_layer = False
            _wechat_switched = False
            # 2026-12-23 用户要求:能微信登录的平台一律优先微信登录。
            # 旧逻辑一旦页面自带默认 App 码就直接跳过入口点击,导致 B站/知乎/微博/
            # CSDN 等配置了微信入口的平台实际一直在出 App 码 —— 这里必须先切微信。
            if config.get("prefer_wechat") and _entry_sels:
                _wechat_switched = _entry_plan(
                    page,
                    context,
                    [_entry_sels],
                    wait_s=2.5,
                    qr_sels=_qr_wait_sels,
                    on_click=_log_click,
                )
                if _wechat_switched:
                    logger.info("[scan_login] 已按微信优先切换登录方式")
                    # 给页面把默认码替换成微信码/弹出微信授权层留出渲染时间
                    page.wait_for_timeout(800)
            if _wechat_switched:
                _auto_layer = _auto_layer_started()
            elif _qr_already_there:
                logger.info("[scan_login] 登录页已自带二维码(无需点入口)")
            elif (config.get("scan_tab_selectors") or ()) and _entry_sels:
                _hit = _entry_plan(
                    page,
                    context,
                    [_entry_sels],
                    wait_s=2.0,
                    qr_sels=_qr_wait_sels,
                    on_click=_log_click,
                )
                if not _hit and not _auto_layer_started():
                    # 同下:把"等页面水合"的固定等待折进预算(原来是 wait_for_timeout(1000))
                    _entry_plan(
                        page,
                        context,
                        [
                            *scan_plans,
                            'text=扫码登录',
                            'text=二维码登录',
                            'text=微信登录',
                            'text=登录',
                        ],
                        wait_s=3.5,
                        qr_sels=_qr_wait_sels,
                        on_click=_log_click,
                    )
                _auto_layer = _auto_layer_started()
            elif not _auto_layer_started():
                # 2026-09-30 三次提速:这里原本还有一句 `wait_for_timeout(800/1000)` 的
                # "等页面水合"固定等待。它与"预算内轮询可点候选"是同一件事的两种写法,
                # 而固定等待在慢机上只会叠加(页面没渲染完就白等,渲染完了也已经过去)。
                # 现在把它折进预算:`_entry_plan` 每 120ms 就重新问一次"有候选可点吗",
                # 候选一出现立刻点 —— 省下的是纯等待,慢平台收益最大(博客园/简书这类)。
                _entry_plan(
                    page,
                    context,
                    [*scan_plans, 'text=扫码登录', 'text=二维码登录', 'text=微信登录', 'text=登录'],
                    wait_s=3.5,
                    qr_sels=_qr_wait_sels,
                    on_click=_log_click,
                )
                _auto_layer = _auto_layer_started()
            else:
                _auto_layer = True
                logger.info("[scan_login] 登录层由页面自行弹出,跳过点击入口")

            # 3. 截图初始登录页(含二维码)
            # 2026-09-30 提速:码没渲染出来先等到渲染(上限 2s = 旧固定值,命中即走)。
            # 等不到也不影响出码 —— _update_qr_screenshot 自己会按"提取原图 → 码容器截图
            # → 定位裁剪 → 整屏"四级兜底,与旧实现同一出口。
            # 页面自行弹层的平台(抖音)给更长的等待:它的码由自己的动画组件合成,实测 8s 才
            # 到 180x180 —— 但这不是"卡住",进度阶梯会如实显示"生成二维码"。
            task.stage = "rendering"
            task.message = "正在生成二维码…"
            _persist_task(task)
            # 页面自己弹层的(抖音):码由它的动画组件合成,实测 8.3s 才到 180x180 ——
            # 这一段是平台自己的渲染节奏,给足预算但一直轮询(一就绪立刻取,不等满)。
            _wait_for_page_ready(page, _qr_wait_sels, timeout_s=10.0 if _auto_layer else 2.0)
            _update_qr_screenshot(task, page)
            task.stage = "ready"

            if config.get("prefer_wechat") or config.get("wechat_scan"):
                task.message = f"请用微信扫描二维码登录 {config['name']}"
            else:
                task.message = f"请用 {config['name']} App 扫描二维码"
            logger.info(f"[scan_login] 任务 {task.task_id} 进入等待扫码状态")
            _persist_task(task)  # P2 修复(2026-08-06): 状态变更同步到 Redis

            # 自适应检测状态初始化(2026-09-30):oschina 这类点微信图标后**整页跳**
            # open.weixin.qq.com 的平台,授权页跳转发生在进入主循环之前 ——
            # 这里按当前 URL 补一次授权页判定,并记下扫码前的 cookie 名基线。
            _adaptive_cfg = config.get("adaptive_oauth")
            _saw_oauth = bool(
                _adaptive_cfg and re.search(_adaptive_cfg["oauth_url_pattern"], page.url)
            )
            _cookie_baseline: set[str] = set()
            if _adaptive_cfg:
                try:
                    _cookie_baseline = {
                        c["name"] for c in context.cookies() if c.get("value")
                    }
                except Exception:
                    _cookie_baseline = set()
            if _saw_oauth:
                logger.info(
                    f"[scan_login] 任务 {task.task_id} 自适应检测:进入主循环时已在授权页, "
                    f"cookie 基线 {len(_cookie_baseline)} 个名字"
                )

            # 4. 轮询检测登录成功
            # 2026-09-30:5→10 分钟。多步验证(扫码后短信码往来)需要余量,5 分钟
            # 实测不够人在环上往返;二维码自身 2 分钟过期与此窗口独立。
            timeout_seconds = 10 * 60
            start_time = time.time()
            # 2026-09-30 提速:旧值 0.0 配合"每 2 秒才更新一次"的节流,会让**刚出好的第一
            # 帧**被最多推迟 2 秒才截(循环第一轮就在节流窗口里)。这里改成"允许立刻截",
            # 首帧紧跟出码,后续仍按 2 秒节流 —— 行为不变,只是不再白等。
            last_screenshot_time = start_time - 2.0
            # 见下方"每 2 秒更新一次截图"处:首轮只截图、不做过期刷新判定
            qr_settled = False

            while not task._stop_event.is_set():
                # 2026-09-30 任务交互:短信验证码等多步验证由 API 端点投递,此处消费。
                # 必须在任务线程内执行 —— sync Playwright 非线程安全。
                _drain_interactions(task, page)
                # P2 修复(2026-08-06): 检测其它实例的状态变更(取消/过期),
                # 避免本线程在跨实例取消后继续运行并覆盖终态
                _redis = _TASK_STORE._get_redis()
                if _redis:
                    try:
                        _raw = _redis.get(_TASK_STORE._key(task.task_id))
                        if _raw:
                            _remote = json.loads(_raw)
                            _rs = _remote.get("status")
                            if _rs in ("cancelled", "expired"):
                                task.status = _rs
                                task.message = _remote.get("message", "") or (
                                    "用户取消" if _rs == "cancelled"
                                    else "二维码已过期,请重新发起扫码登录"
                                )
                                task.completed_at = time.time()
                                logger.info(f"[scan_login] 任务 {task.task_id} 检测到远端终态: {_rs}")
                                break
                    except Exception:
                        pass

                if time.time() - start_time > timeout_seconds:
                    task.status = "timeout"
                    task.message = f"等待超时(> {timeout_seconds}s)"
                    task.completed_at = time.time()
                    logger.warning(f"[scan_login] 任务 {task.task_id} 超时")
                    _persist_task(task)  # P2 修复(2026-08-06): 终态同步到 Redis
                    break

                # 每 2 秒更新一次截图
                if time.time() - last_screenshot_time >= 2.0:
                    # 2026-09-30 提速:第一轮只截图、不做"过期刷新"判定。实测(头条 App 码)
                    # 码区刚进 DOM 时会先挂上 `qrcode-tip` 提示类,此时码并没渲染 ——
                    # 判定这时候跑会**误报过期**,点一次刷新再多等 2s,而这一轮本来就是
                    # 用户等得最久的那一眼。判定从第二轮起照旧。
                    if qr_settled:
                        # 2026-09-29:二维码有有效期(头条 ~140s 实测),过期后码区变
                        # "点击刷新"提示图,弹窗里的截图用户根本没法扫(用户实际踩坑,
                        # 首次扫码失败即此因——码本身是真的,只是过期没人刷)。
                        # 平台可配 qr_refresh_selectors,项为二选一:
                        #   字符串 sel            → 检测+点击同一元素
                        #   (detect_sel, click_sel) → 检测 A(如过期提示覆盖层)、点击 B(刷新按钮,
                        #     可能常驻可见,绝不能凭"可见"就点,必须由 detect 态守门)
                        # 探测轻量(is_visible 立即返回);click 用 JS click 绕弹层 mask
                        # (头条 ttp-modal-mask 会拦普通 click 的 actionability)。
                        _refresh_hit = False
                        for _item in config.get("qr_refresh_selectors", ()):
                            _det, _clk = (
                                _item if isinstance(_item, (tuple, list)) else (_item, _item)
                            )
                            try:
                                _el = page.locator(_det).first
                                if not _el.is_visible():
                                    continue
                                try:
                                    page.evaluate(
                                        "s => document.querySelector(s)?.click()", _clk
                                    )
                                except Exception:
                                    page.locator(_clk).first.click(timeout=2000, force=True)
                                _refresh_hit = True
                                break
                            except Exception:
                                continue
                        if _refresh_hit:
                            logger.info(
                                f"[scan_login] 任务 {task.task_id} 检测到二维码过期,已点击刷新出新码"
                            )
                            # 点完不再固定等 2s:等码重新渲染出来就走(等不到才等满)。
                            if not _wait_for_page_ready(page, _qr_wait_sels, timeout_s=2.0):
                                page.wait_for_timeout(500)
                    _update_qr_screenshot(task, page)
                    last_screenshot_time = time.time()
                    qr_settled = True

                # 检查 cookies
                cookies = context.cookies()
                cookies_dict = {c["name"]: c["value"] for c in cookies if c.get("value")}

                # 2026-09-15 终审修复:people 等平台使用框架通用会话 cookie,
                # 主检测必须同时命中登录后 URL,否则登录页一打开就误报
                _require_url_match = bool(config.get("require_url_match"))
                _url_ok = _url_matches_success(config, page.url)

                # 命中目标 cookie?(2026-09-16:改用 _cookie_hits,支持前缀通配)
                _matched = [
                    t for t in _cookie_hits(config, cookies_dict)
                    if (_url_ok or not _require_url_match)
                    and not _login_layer_blocks_success(task.platform, config, page)
                ]
                if _matched:
                    logger.info(f"[scan_login] 任务 {task.task_id} 检测到登录 cookie: {_matched[0]}")
                    task.cookies = {k: v for k, v in cookies_dict.items() if k in _matched}
                    # 落库集按平台归属筛(域名优先),不再用 5 项名字黑名单
                    task.all_relevant_cookies = _collect_platform_relevant(
                        _account_platform_of(task.platform), cookies_dict, cookies, config
                    )
                    task.status = "success"
                    task.message = f"登录成功,获取到 {len(task.all_relevant_cookies)} 个 cookies"
                    task.completed_at = time.time()

                    # 截图最终状态
                    _update_qr_screenshot(task, page)

                    # 登录态快照:给下一次"会话复用"用(Chromium 自身落盘不可依赖,见快照函数注释)
                    _save_session_cookies(task.platform, context, task=task)

                    # 异步保存到后端账号
                    _schedule_account_save(task)
                    _persist_task(task)  # P2 修复(2026-08-06): 成功终态同步到 Redis

                if task.status == "success":
                    break

                # 检查 URL 跳转(2026-09-15 终审:改用统一的 _url_matches_success 判定)
                current_url = page.url
                if _url_matches_success(config, current_url) and not _login_layer_blocks_success(task.platform, config, page):
                    # URL 已跳转,可能已登录
                    logger.info(f"[scan_login] 任务 {task.task_id} URL 跳转: {current_url}")
                    # 再检查一次 cookies(可能还没设置;2026-09-16:通配感知,min_len=0)
                    _present = _cookie_hits(config, cookies_dict, min_len=0) if cookies_dict else []
                    if _present:
                        task.cookies = {k: v for k, v in cookies_dict.items() if k in _present}
                        task.all_relevant_cookies = _collect_platform_relevant(
                            _account_platform_of(task.platform), cookies_dict, cookies, config
                        )
                        task.status = "success"
                        task.message = f"登录成功(URL 跳转),获取到 {len(task.all_relevant_cookies)} 个 cookies"
                        task.completed_at = time.time()
                        _update_qr_screenshot(task, page)
                        # 登录态快照:给下一次"会话复用"用
                        _save_session_cookies(task.platform, context, task=task)
                        _schedule_account_save(task)
                        _persist_task(task)  # P2 修复(2026-08-06): 成功终态同步到 Redis
                        break

                # 自适应登录检测(2026-09-30,adaptive_oauth 配置门控):
                # success_cookies 名单过时的平台自愈通道。实证(oschina):页面已登录而
                # _user_token/osc 双双不命中、URL 也不在旧特征里 —— 上面两条主检测永远哑火。
                # 判据:页面去过授权页 → 现在回到本域且不在登录页 → cookie 罐出现基线之外
                # 的新名字。落库走 _collect_platform_relevant 的域名归属表,不依赖名单名。
                if _adaptive_cfg and task.status in ("waiting_scan", "scanned"):
                    _now_url = page.url
                    if re.search(_adaptive_cfg["oauth_url_pattern"], _now_url):
                        # 还停在授权页:基线持续取"扫码前最后时刻"的名字集
                        _saw_oauth = True
                        _cookie_baseline = set(cookies_dict)
                    elif _saw_oauth and re.search(
                        _adaptive_cfg["site_url_pattern"], _now_url
                    ) and not _url_is_login_page(_now_url):
                        # 页面离开授权页回到本站 = 用户已扫码确认(通用 Playwright 流
                        # 原本从不设 scanned,弹窗防误杀与免倒计时都认这个状态)。
                        if task.status == "waiting_scan":
                            task.status = "scanned"
                            task.message = "已扫码,授权回调中…"
                            _persist_task(task)
                        _new_names = {k for k in cookies_dict if k not in _cookie_baseline}
                        if _new_names:
                            _dbg_dom = {c["name"]: c.get("domain", "") for c in cookies}
                            logger.info(
                                f"[scan_login] 任务 {task.task_id} 自适应命中(授权回调回站): "
                                f"url={_now_url[:120]}, 新cookie={sorted(_new_names)}, "
                                f"domains={_dbg_dom}"
                            )
                            task.cookies = {
                                k: v for k, v in cookies_dict.items() if k in _new_names
                            }
                            task.all_relevant_cookies = _collect_platform_relevant(
                                _account_platform_of(task.platform),
                                cookies_dict, cookies, config,
                            )
                            task.status = "success"
                            task.message = (
                                f"登录成功(自适应检测),获取到 {len(task.all_relevant_cookies)} 个 cookies"
                            )
                            task.completed_at = time.time()
                            _update_qr_screenshot(task, page)
                            # 登录态快照与其他成功分支一致:漏存会让下次"会话复用"和云端账号存档缺这份登录态
                            _save_session_cookies(task.platform, context, task=task)
                            _schedule_account_save(task)
                            _persist_task(task)
                            break
                        elif task.message != "已回到站点,等待登录 cookie 落地…":
                            task.message = "已回到站点,等待登录 cookie 落地…"
                            _persist_task(task)

                # 诊断转储(2026-09-30,SCAN_LOGIN_DEBUG_DIR 门控;取证用,取值只记长度)
                _debug_dir = os.environ.get("SCAN_LOGIN_DEBUG_DIR")
                if _debug_dir and task.status in ("waiting_scan", "scanned"):
                    try:
                        os.makedirs(_debug_dir, exist_ok=True)
                        with open(
                            os.path.join(_debug_dir, f"{task.task_id}.json"),
                            "w", encoding="utf-8",
                        ) as _df:
                            json.dump(
                                {
                                    "ts": time.time(),
                                    "url": page.url,
                                    "status": task.status,
                                    "saw_oauth": _saw_oauth,
                                    "baseline_n": len(_cookie_baseline),
                                    "cookies": [
                                        {
                                            "name": c["name"],
                                            "domain": c.get("domain", ""),
                                            "len": len(c.get("value") or ""),
                                        }
                                        for c in cookies
                                        if c.get("value")
                                    ],
                                },
                                _df, ensure_ascii=False, indent=1,
                            )
                    except Exception:
                        pass

                page.wait_for_timeout(1500)

            # 清理(2026-09-30 会话复用票:常驻档 context.close() 即关浏览器,统一走 lease)
            lease.close()

    except Exception as e:
        logger.exception(f"[scan_login] 任务 {task.task_id} 异常")
        task.status = "failed"
        task.message = f"扫码登录异常:{type(e).__name__}: {str(e)[:200]}"
        task.completed_at = time.time()
        _persist_task(task)  # P2 修复(2026-08-06): 终态同步到 Redis
    finally:
        # 共享内置浏览器下,任务自己开的标签页只能靠自己收尾:任何提前 return(登录页打不开)
        # 或异常路径都必须关掉本任务标签,否则会把标签页残留在用户内置浏览器里。
        if lease is not None:
            lease.close()


def _pick_qr_clip(
    box: dict[str, Any] | None,
    viewport_w: int,
    viewport_h: int,
    *,
    min_side: int = 120,
    pad: int = 16,
) -> dict[str, float] | None:
    """把"二维码元素的盒子"折成可截的 clip 矩形;不合格返回 None(调用方退回整屏)。

    为什么需要它:`page.screenshot(full_page=False)` 截的是**整个登录页**,二维码只占其中
    一小块 —— 2026-09-29 用户实拍知乎那张,二维码在 1024x720 的画面里不足 200px,
    手机对着屏幕扫很难对上,这正是"扫码不好使"里最直觉的那一层。
    判据保守:盒子必须量得到、边长够大、且裁后仍在视口内(越界就收缩而不是外扩)。
    """
    if not box:
        return None
    try:
        x = float(box.get("x", -1))
        y = float(box.get("y", -1))
        w = float(box.get("width", 0))
        h = float(box.get("height", 0))
    except (TypeError, ValueError):
        return None
    if x < 0 or y < 0 or w < min_side or h < min_side:
        return None
    left = max(0.0, x - pad)
    top = max(0.0, y - pad)
    right = min(float(viewport_w), x + w + pad)
    bottom = min(float(viewport_h), y + h + pad)
    cw = right - left
    ch = bottom - top
    if cw < min_side or ch < min_side:
        return None
    return {"x": left, "y": top, "width": cw, "height": ch}


# 二维码元素候选(顺序即优先级:明确的 qrcode 语义容器 > 通用位图载体)。
# 刻意不写"第一个 img":登录页上 logo 也是 img,截了等于给用户一张扫不了的图。
_QR_ELEMENT_SELECTORS: tuple[str, ...] = (
    '[class*="qrcode"] img',
    '[id*="qrcode"] img',
    '[class*="qr-code"] img',
    '[class*="qrcode"] canvas',
    '[class*="qr-code"] canvas',
    '[class*="qrcode"] svg',
    '[class*="qrcode"]',
    '[id*="qrcode"]',
    # 2026-09-29:QQ 企鹅号 om.qq.com 实测 —— ptlogin2 快捷登录二维码是
    # <img id="qrlogin_img" class="qrImg" src="https://xui.ptlogin2.qq.com/ssl/ptqrshow?...">
    # id/class 都不含 "qrcode",src 是 https 非 data:image,必须点名;
    # 且要排在 img[data:image] 之前 —— 腾讯验证码框(captcha.gtimg)里有 300×214 的
    # data:image 滑块底图,跨 frame 找码时若先扫到它会误裁验证码。
    "#qrlogin_img",
    'img[src*="ptqrshow"]',
    'img[src^="data:image"]',
    # 2026-09-29:跨站内嵌的二维码 iframe —— 截图是合成像素,clip 住 iframe 的
    # bounding_box 即可(不需要进 frame 取内部元素)。思否"微信登录"实测把
    # open.weixin.qq.com/connect/qrconnect 嵌进来,主页面选择器全数落空。
    'iframe[src*="qrconnect"]',
    '[class*="qrCode"] iframe',
    "canvas",
)


def _click_selector_anywhere(context: Any, selector: str) -> bool:
    """在浏览器上下文的任一页面里点掉选择器;主页优先,其余页新→旧。

    2026-09-29:搜狐号登录层极少数情况 window.open 新窗 —— 主页定位不到弹层
    元素时,到上下文其它页找同选择器点掉。找不到/点不中返回 False(调用方
    按计划继续,不影响主流程)。
    """
    pages = list(getattr(context, "pages", []) or [])
    ordered = pages[:1] + list(reversed(pages[1:]))
    for pg in ordered:
        try:
            loc = pg.locator(selector).first
            if loc.count() == 0 or not loc.is_visible():
                continue
            loc.click(timeout=2000)
            return True
        except Exception:  # noqa: BLE001 — 单页失败换下一页
            continue
    return False


def _find_qr_clip(pg: Any, vp_w: int, vp_h: int) -> dict[str, float] | None:
    """在一页里找二维码 clip 盒:先主 DOM,再全部嵌套 frame;两遍尺寸门槛。

    2026-09-29 跨 frame:企鹅号 ptlogin2 的码在 xui.ptlogin2.qq.com 嵌套 iframe
    里,主页面 locator 够不着;locator.bounding_box() 返回主视口坐标,可直接喂
    page.screenshot(clip=...)。选择器优先级与主 DOM 一致(#qrlogin_img 等点名
    选择器排在 data:image/canvas 兜底之前,避免误裁腾讯验证码滑块底图)。
    两遍门槛:同一选择器命中的盒子先按 120px 高标准裁,尺寸不足(80~119px)
    就地降档救援,再轮到下一选择器 —— 选择器优先级(置信度)始终压过尺寸。
    背景:ptlogin2 的码实测只有 87×87,不降档就只能整屏,手机不好扫;而
    sohu 首页 60×60 推广码在两档之下仍然会拒。
    """
    sources: list[Any] = [pg.main_frame, *[f for f in getattr(pg, "frames", []) if f is not pg.main_frame]]
    for sel in _QR_ELEMENT_SELECTORS:
        for fr in sources:
            try:
                loc = fr.locator(sel).first
                if loc.count() == 0 or not loc.is_visible():
                    continue
                box = loc.bounding_box()
                # 同源两档:120 高标准 → 80 救援;都不合格(如 60×60 推广码)才换下一源
                clip = _pick_qr_clip(box, vp_w, vp_h, min_side=120)
                if clip is None:
                    clip = _pick_qr_clip(box, vp_w, vp_h, min_side=80)
                if clip is not None:
                    return clip
            except Exception:  # noqa: BLE001 — 单源读不到就试下一个
                continue
    return None


# ---------------------------------------------------------------------------
# 页面就绪就往下走(2026-09-30 提速):把"固定等 N 秒"换成"条件一到立刻走"。
#
# 起因(本机实测,platform=toutiao_app,同一台机器):
#   sync_playwright + launch + new_context + goto 合计 ≈ 1.25s,
#   而固定等待 goto 后 3s + 切 tab 后 1.5s + 截图前 2s = 6.5s ⇒ 首个二维码 7.8s 才可用。
#   即用户等的那 7.8 秒里**八成是空等** —— 页面早就渲染好了,代码还在 sleep。
#
# 二次提速(同日,用户实测"最快的开源中国还要十几秒"):上面那三处只是第一层。真正把
# **所有**平台钉在 3.5~8s 的是"点入口之前那两段固定等待"(配了点名入口时 4s 就绪探测
# + 1.2s 兜底,点完再固定 1.5s)。改成分段各有上限、命中即走之后,23 个平台实测:
#   掘金 1.2s / B站 1.4s / 快手 1.5s / 知乎 1.5s / 小红书 1.9s / CSDN 2.2s /
#   思否 2.7s / 开源中国 3.7s / 头条App 4.3s / 微博 4.4s(其余平台 1.0~11.4s)
# 唯一的硬约束是抖音(10~16s):它的登录层与二维码都由站点自己的动画组件合成,实测
# 8.3s 才到 180x180 —— 这是目标站点自身的节奏,不是我们的等待。
#
# 判据与固定等待**不等价但更严**(固定等待失败时照样往下走,这里也不会把任务判失败):
#   选择器全部落空 ⇒ 等满 fallback 秒数后返回,后面照样截图,与旧行为逐字一致;
#   任一选择器命中有尺寸元素 ⇒ 立刻返回,省掉的是纯等待。
# 为什么不用 page.wait_for_selector:它只认一个选择器、抛异常,而这里要"多个候选里任一"
# 且失败必须静默降级;批量 evaluate 一次往返就把全部候选问完(逐个 is_visible 是 N 次往返,
# 反而把省下的时间又还回去)。
# ---------------------------------------------------------------------------
_QR_READY_PROBE_JS = """(arg) => {
  const min = arg.min;
  for (const sel of arg.sels) {
    let els;
    try { els = document.querySelectorAll(sel); } catch (e) { continue; }
    for (const el of els) {
      const r = el.getBoundingClientRect();
      const w = r.width || el.width || 0;
      const h = r.height || el.height || 0;
      if (w >= min && h >= min) return true;
    }
  }
  for (const c of document.querySelectorAll('canvas')) {
    const ow = c.width || 0;
    const oh = c.height || 0;
    if (Math.min(ow, oh) < min) continue;
    const r = c.getBoundingClientRect();
    if (r.width >= min && r.height >= min) return true;
  }
  return false;
}"""

# Playwright 专有语法(text=xxx / :has-text())在 document.querySelectorAll 里是 SyntaxError。
# 这一族出现在**通用兜底清单**里,直接丢给浏览器只会白跑往返(每个候选都要 reject 一次),
# 所以送进浏览器前先滤掉;它们仍由 _click_selector_anywhere 按 Playwright 语义去点。
_PW_ONLY_SELECTOR_RE = re.compile(r"text=|:has-text\(")


def _browser_safe(selectors: Sequence[str]) -> list[str]:
    """只留浏览器 DOM 能直接吃的选择器(text= / :has-text() 是 Playwright 专有语法,
    丢进 querySelectorAll 只会白跑一次往返去 reject 它)。
    """
    return [s for s in selectors if s and not _PW_ONLY_SELECTOR_RE.search(str(s))]


# 兼容旧调用名(与 _browser_safe 同一份实现,禁止各写一遍)
_browser_safe_selectors = _browser_safe


# 默认候选:码语义容器 / 通用位图载体 / 码 iframe。刻意不写裸 "img"(登录页 logo 也是 img,
# 等一个必然出现的元素等于没等)。平台配置的 qr_image_selectors 与 qr_element_screenshot
# 由调用方前置拼进来 —— 那是已经过探针实锤的选择器,比这里的通用猜测更早命中。
_DEFAULT_QR_READY_SELECTORS: tuple[str, ...] = (
    '[class*="qrcode"] img',
    '[id*="qrcode"] img',
    '[class*="qr-code"] img',
    '[class*="qrcode"] canvas',
    '[class*="qrCode"] canvas',
    '[class*="qrcode"]',
    '[id*="qrcode"]',
    'img[src^="data:image"]',
    'iframe[src*="qrconnect"]',
)


def _ready_probe(page: Any, selectors: Sequence[str], min_side: int = 120) -> bool:
    """一次往返问完所有候选:页面里是否已有"够大的码载体"。任何异常都当未就绪。"""
    sels = _browser_safe_selectors(selectors)
    if not sels:
        return False
    try:
        return bool(page.evaluate(_QR_READY_PROBE_JS, {"sels": sels, "min": min_side}))
    except Exception:  # noqa: BLE001 — 探测失败绝不能影响主流程
        return False


def _entry_probe(page: Any, selectors: Sequence[str]) -> bool:
    """入口元素就绪(可点位置已量到)。判据是 bounding_box 而非 is_visible,理由同码容器截图。"""
    for sel in selectors:
        try:
            box = page.locator(sel).first.bounding_box()
            if box and box.get("width", 0) >= 4 and box.get("height", 0) >= 4:
                return True
        except Exception:  # noqa: BLE001 — 单个候选失败换下一个
            continue
    return False


def _wait_for_page_ready(
    page: Any,
    selectors: Sequence[str],
    *,
    timeout_s: float,
    poll_ms: int = 120,
    probe: Any = None,
) -> bool:
    """轮询到"至少一个候选就绪"或超时。返回是否命中就绪(仅用于日志)。

    注意不要写 time.sleep:探针/测试要能把等待压缩掉,统一走 page.wait_for_timeout。
    """
    check = probe or _ready_probe
    deadline = time.monotonic() + max(0.0, timeout_s)
    while True:
        if check(page, selectors):
            return True
        if time.monotonic() >= deadline:
            return False
        page.wait_for_timeout(poll_ms)


def _qr_ready_selectors(config: Mapping[str, Any]) -> tuple[str, ...]:
    """等"码渲染出来"的候选集:平台点名的选择器在前(更准),通用默认兜底。"""
    out: list[str] = []
    for key in ("qr_image_selectors", "qr_element_screenshot"):
        v = config.get(key)
        if isinstance(v, str):
            out.append(v)
        elif isinstance(v, (list, tuple)):
            out.extend(str(x) for x in v)
    out.extend(_DEFAULT_QR_READY_SELECTORS)
    # 去重保序(同一选择器重复问一遍只是白跑一次浏览器往返)
    return tuple(dict.fromkeys(out))


# 登录入口的"可点"判据见 `_sel_clickable_now`:必须走 Playwright 自己的可见性语义,
# 自写 `querySelector` + `elementFromPoint` 会被 SSR 骨架里的同名隐藏兄弟节点骗到
# (头条/掘金实测初版就这么恒判 false,一次都点不中)。


def _sel_clickable_now(pg: Any, selector: str) -> bool:
    """**不等待**地判"这个选择器现在有没有可点的元素"。

    必须用 Playwright 的 `is_visible()` 而不是自己写 `querySelector` + `elementFromPoint`:
    实测头条/掘金的登录入口在 SSR 骨架里有一份 display:none 的同名兄弟节点,
    `querySelector` 拿到的正是它,于是自写判据恒 false、真正的可见按钮一次也点不到
    —— 表现就是"点了但没反应",比不点更慢(白等一轮预算)。该节点由 Playwright 的
    可见性语义天然跳过(`locator(sel).first` 取的是**可见**的那个)。
    """
    try:
        if pg.locator(selector).count() == 0:
            return False
    except Exception:  # noqa: BLE001 — 选择器非法/页面已导航:当未就绪
        return False
    try:
        return bool(pg.locator(selector).first.is_visible())
    except Exception:  # noqa: BLE001
        return False


def _click_selector_any_page(context: Any, selector: str) -> bool:
    """在上下文任一页面里点掉选择器(可见性判据同 `_click_selector_anywhere`)。

    与 `_click_selector_anywhere` 的差别只有一个:调用方已经确认过"主页面现在可点",
    所以这里不再重复判可见,而是直接点(省一次往返)。
    """
    pages = list(getattr(context, "pages", []) or [])
    for pg in pages[:1] + list(reversed(pages[1:])):
        try:
            loc = pg.locator(selector).first
            if loc.count() == 0 or not loc.is_visible():
                continue
            loc.click(timeout=1500)
            return True
        except Exception:  # noqa: BLE001 — 单页失败换下一页
            continue
    return False


def _entry_plan(
    page: Any,
    context: Any,
    plans: Sequence[Any],
    *,
    wait_s: float,
    qr_sels: Sequence[str],
    on_click: Any = None,
) -> bool:
    """等"某个候选入口可点"→ 点它 → 等码出现;命中返回 True。

    与旧写法的差别(这是各平台 opening 阶段 3~8s 的真正来源):
    旧:先无条件 sleep(3s / 4s / 1.2s)再逐个 `is_visible` + 原生 click + 固定 sleep(1.5s),
        而且"没点中"也要把整段 sleep 走完。
    新:**一个总预算** `wait_s` 内轮询"现在有没有可点的候选" —— 逐个候选只做一次
        `is_visible`(不等待),一命中立刻点、点完立刻等码;命中即返回。
    预算耗尽返回 False,调用方按原固定等待兜底,行为不会比旧版差。
    """
    deadline = time.monotonic() + max(0.0, wait_s)
    clicked_once = False
    while True:
        for plan in plans:
            steps = list(plan) if isinstance(plan, (list, tuple)) else [plan]
            clicked: list[str] = []
            for step_idx, sel in enumerate(steps):
                sel_s = str(sel)
                # 多步入口(先点「登录」开弹层 → 再点弹层里的微信入口)中,弹层/DOM
                # 需要一点时间渲染;旧逻辑点完第一步立刻判下一步不可见就放弃,导致
                # 好看视频这类平台退回默认 App 码。这里仅在已成功点过前一步时等待
                # 下一步出现(最多 2s),单步入口完全不受影响。
                if step_idx > 0 and clicked:
                    next_deadline = time.monotonic() + 2.0
                    while not _sel_clickable_now(page, sel_s) and time.monotonic() < next_deadline:
                        page.wait_for_timeout(120)
                if not _sel_clickable_now(page, sel_s):
                    continue
                if _click_selector_any_page(context, sel_s):
                    clicked.append(sel_s)
            if not clicked:
                continue
            clicked_once = True
            if on_click is not None:
                on_click(clicked)
            # 点完立刻等码(命中即走);还没出码就按剩余预算继续试下一个候选
            if _wait_for_page_ready(page, qr_sels, timeout_s=1.6):
                return True
            break  # 这一轮命中过就不在同一轮里继续点别的候选
        if time.monotonic() >= deadline:
            # 点到过但码还没出:也返回 True —— 调用方不该再"补点一次"(那会打乱页面形态)
            return clicked_once
        page.wait_for_timeout(120)


def _extract_qr_image(page: Any, selectors: Sequence[str]) -> str | None:
    """2026-09-30 统一「码图直接获取」:按平台配置的选择器定位码载体,提取原图。

    与头条纯 HTTP 通道同一目标 —— 弹窗给用户的是干净的官方二维码原图,而不是
    登录页截图。支持两类载体:
    - <img>:src 为 data:image/* 直接解码;http(s) src 服务端拉取(头条同款手法)
    - <canvas>:toDataURL('image/png') 导出(知乎等 canvas 渲染码)
    任一命中(渲染宽 ≥120px 防误抓图标)即返回 base64 PNG;全败返回 None,
    调用方回退截图兜底 —— 提取不到不影响出码,只是退回旧体验。
    """
    for sel in selectors:
        try:
            loc = page.locator(sel)
            # 浏览器端一次性预筛(可见 + 渲染宽 ≥120px)再逐个提取:
            # 快手等页面存在几十个 16px data:PNG 图标,码 img 排位靠后,
            # 逐个 is_visible 遍历既慢又会被 count 截断漏掉真码
            idxs = loc.evaluate_all(
                "els => els.map((el, i) => { const r = el.getBoundingClientRect();"
                " return { i, w: Math.round(r.width), vis: r.width > 0 && r.height > 0 }; })"
                ".filter(x => x.vis && x.w >= 120).map(x => x.i)"
            )
            for i in idxs[:5]:
                cand = loc.nth(i)
                data_url: str | None = cand.evaluate(
                    "el => el.tagName === 'CANVAS' ? el.toDataURL('image/png') : el.src"
                )
                if not data_url:
                    continue
                if data_url.startswith(("data:image/png", "data:image/jpeg")):
                    _, _, b64 = data_url.partition(",")
                    if b64:
                        return b64
                elif data_url.startswith(("http://", "https://")):
                    import httpx

                    from app.services.screenshot_service import (
                        _validate_url_ssrf,
                        httpx_ssrf_request_hook,
                    )

                    # 2026-11-01 安全强化:`data_url` 取自**远端页面 DOM**(页方可控),此前这里是
                    # 裸调 + follow_redirects=True ⇒ 一个公网登录页就能把 http://169.254.169.254/
                    # 或内网元数据端点拉回来。现入口过一次、每一跳再过一次(重定向由 httpx 自己跟,
                    # 前置判断救不了第二跳)。被拦下就跳过这枚候选,继续下一枚 —— 判不了不判死,
                    # 但绝不放行。
                    ok_url, _reason = _validate_url_ssrf(data_url)
                    if not ok_url:
                        continue
                    # 用显式 Client 而不是 httpx.get():模块级便捷 API 不吃 event_hooks
                    # (mypy 在 httpx._api.get 上直接报 call-arg),而这一格要的正是逐跳复检。
                    with httpx.Client(
                        timeout=10.0,
                        follow_redirects=True,
                        event_hooks={"request": [httpx_ssrf_request_hook]},
                    ) as client:
                        r = client.get(data_url)
                    # 2026-09-30:微信官方码(connect/qrcode)下发的是 **JPEG**,
                    # 只认 PNG 魔数会把 oschina 这类"能直取原图"的平台白退回截图。
                    if r.status_code == 200 and (
                        r.content[:8].startswith(b"\x89PNG") or r.content[:3] == b"\xff\xd8\xff"
                    ):
                        return base64.b64encode(r.content).decode("ascii")
        except Exception as e:  # noqa: BLE001 — 单个候选失败继续下一个
            logger.debug(f"[scan_login] 码图提取候选失败 {sel}:{e}")
    return None


def _render_qr_png(content: str) -> str | None:
    """2026-09-30 segno 生成码图 PNG(base64)。

    知乎等"码 canvas 画入跨域图被污染"的平台,用页面自己 token 接口响应里的
    link 重绘 —— 扫码内容与官方 canvas 码完全一致,等效官方原图体验。
    """
    try:
        import io

        import segno

        qr = segno.make(content, error="m")
        buf = io.BytesIO()
        qr.save(buf, kind="png", scale=8, border=2, dark="#000000", light="#ffffff")
        return base64.b64encode(buf.getvalue()).decode("ascii")
    except Exception as e:  # noqa: BLE001 — 生成失败回退截图
        logger.debug(f"[scan_login] 码图重绘失败:{e}")
        return None


def _capture_candidate_pages(task: ScanTask, page: Any) -> list[Any]:
    """返回出码截图/提图时的页面优先顺序。

    微信优先平台点击微信入口后通常新开 open.weixin.qq.com 弹窗页,原主页面仍留着
    平台 App 默认二维码。若仍先读主页面,就会把旧 App 码当成微信码展示给用户。
    因此存在弹窗页时:微信授权页优先,其次是其它子页,主页面最后兜底。
    """
    cfg = PLATFORM_SCAN_CONFIG.get(task.platform, {})
    pages = [page]
    try:
        # 2026-12-26: 共享内置浏览器上下文里还有用户自己的标签页 —— 不能直接拿
        # page.context.pages(那是整个内置浏览器)，优先用本任务受控上下文(含弹窗页)。
        own_ctx = getattr(task, "_context", None)
        if own_ctx is not None and hasattr(own_ctx, "pages"):
            others = [p for p in own_ctx.pages if p is not page]
        else:
            others = [p for p in page.context.pages if p is not page]
    except Exception:  # noqa: BLE001 — 上下文不可用时只取主页面
        return pages
    if not others:
        return pages
    if not cfg.get("prefer_wechat"):
        return pages + others

    def _is_open(p: Any) -> bool:
        try:
            if hasattr(p, "is_closed") and p.is_closed():
                return False
            return bool(getattr(p, "url", "") and p.url != "about:blank")
        except Exception:  # noqa: BLE001 — 页面可能已关闭
            return False

    live = [p for p in others if _is_open(p)]
    if not live:
        return pages
    wx_pages: list[Any] = []
    other_pages: list[Any] = []
    for p in live:
        try:
            is_wx = "open.weixin.qq.com" in (p.url or "")
        except Exception:  # noqa: BLE001
            is_wx = False
        (wx_pages if is_wx else other_pages).append(p)
    return [*wx_pages, *other_pages, page]


def _update_qr_screenshot(task: ScanTask, page: Any) -> None:
    """更新任务的二维码图(base64 PNG)。

    2026-09-30 统一「码图直接获取」优先:平台配置 qr_image_selectors 时先尝试
    提取官方码原图(与头条纯 HTTP 通道同一用户体验),失败回退原有截图路径。
    优先只截二维码那一块(见 `_find_qr_clip`);量不到合格盒子时退回整屏 ——
    退回不是失败:整屏至少还能看到页面,比什么都不返回好。
    2026-09-23:主页面全落空时,再试上下文其它页(sohu/微信 OAuth 弹窗形态)。
    2026-12-23:微信优先平台有 open.weixin.qq.com 弹窗页时,弹窗页排在主页面之前;
    网络捕获/旧 DOM 提取也不再拿主页面默认 App 码顶替微信码。
    """
    pages = _capture_candidate_pages(task, page)
    popup_first = bool(pages and pages[0] is not page)
    # 2026-09-30 优先级 1「网络捕获重绘」:qr_capture 平台从页面自己的码接口
    # 响应拿 link/token,segno 重绘干净码。微信优先平台一旦出现授权弹窗页,
    # 主页面接口捕获到的是默认 App 码,必须跳过,改从弹窗页取微信码。
    capture_cfg = PLATFORM_SCAN_CONFIG.get(task.platform, {}).get("qr_capture")
    if capture_cfg and not popup_first:
        with task._lock:
            captured = task._net_captured.get(capture_cfg["store_key"])
        if captured:
            rendered = _render_qr_png(captured)
            if rendered:
                with task._lock:
                    task.qr_image_b64 = rendered
                    task.qr_image_updated_at = time.time()
                _persist_task(task)
                return
        logger.debug(f"[scan_login] {task.platform} 码数据未捕获/重绘失败,降级 DOM 提取或截图")
    # 2026-09-30 优先级 2「DOM 码图直接提取」:按候选页顺序提取官方码原图
    extract_selectors = PLATFORM_SCAN_CONFIG.get(task.platform, {}).get("qr_image_selectors")
    if extract_selectors:
        for p2 in pages:
            extracted = _extract_qr_image(p2, extract_selectors)
            if extracted:
                with task._lock:
                    task.qr_image_b64 = extracted
                    task.qr_image_updated_at = time.time()
                _persist_task(task)
                return
        logger.debug(f"[scan_login] {task.platform} 码图提取落空,回退截图兜底")
    # 2026-09-30 优先级 3「码容器元素截图」:码是动画合成渲染(如抖音
    # #animate_qrcode_container,无独立 img/canvas/bg 载体)的平台,对码容器本身
    # 截图 —— 只有码区没有页面杂物,远优于整页/散点定位截图
    element_shot_sel = PLATFORM_SCAN_CONFIG.get(task.platform, {}).get("qr_element_screenshot")
    if element_shot_sel:
        for p2 in pages:
            try:
                el = p2.locator(element_shot_sel).first
                # bounding box 判定而非 is_visible:fixed 定位元素 offsetParent=null,
                # is_visible 会误报不可见(抖音弹层实测 180×180 正常可截)
                box = el.bounding_box()
                if box and box["width"] >= 120:
                    png = el.screenshot(type="png", timeout=5_000)
                    with task._lock:
                        task.qr_image_b64 = base64.b64encode(png).decode("ascii")
                        task.qr_image_updated_at = time.time()
                    _persist_task(task)
                    return
            except Exception:  # noqa: BLE001 — 本页没有/未渲染,试下一页
                continue
        logger.debug(f"[scan_login] {task.platform} 码容器未定位到,回退截图兜底")
    clip: dict[str, float] | None = None
    target = pages[0]
    for p2 in pages:
        try:
            vp = p2.viewport_size or {}
            vp_w = int(vp.get("width") or 0)
            vp_h = int(vp.get("height") or 0)
            if not (vp_w and vp_h):
                continue
            found = _find_qr_clip(p2, vp_w, vp_h)
            if found is not None:
                clip = found
                target = p2
                break
        except Exception as e:  # noqa: BLE001 — 定位失败换下一页
            logger.debug(f"[scan_login] 二维码元素定位失败(换页):{e}")
            continue
    try:
        png_bytes = target.screenshot(type="png", clip=clip) if clip else target.screenshot(
            type="png", full_page=False
        )
        with task._lock:
            task.qr_image_b64 = base64.b64encode(png_bytes).decode("ascii")
            task.qr_image_updated_at = time.time()
    except Exception as e:
        logger.debug(f"[scan_login] 截图失败:{e}")
        return
    # P2 修复(2026-08-06): 截图变更后同步到 Redis,保证跨实例 qr 轮询取到最新截图
    _persist_task(task)


def _schedule_account_save(task: ScanTask) -> None:
    """异步把扫码结果保存到后端账号(独立线程,不阻塞扫码任务)。"""
    def _save() -> None:
        try:
            asyncio.run(_save_account_async(task))
        except Exception as e:
            logger.exception(f"[scan_login] 保存账号失败:{e}")

    threading.Thread(target=_save, daemon=True).start()


# ---------------------------------------------------------------------------
# 覆盖前镜像(把库里那份旧密文压进有界历史)已于 2026-09-27 抽成唯一出口
# `.publish.credential_history` —— 三个写 credentials_enc 的路径(本模块、保活守护
# cookie_refresh_daemon、前台 PUT /publish/accounts/{id})共用一份实现,
# 判据细节与"为什么只许一份"写在该模块头注。
# ---------------------------------------------------------------------------


async def _save_account_to_db(
    user_id: str,
    platform: str,
    credentials_dict: dict[str, str],
    platform_name: str,
    *,
    verify_msg: str = "扫码登录成功",
    account_id: int | None = None,
) -> int:
    """加密保存账号到 DB,返回 account_id(扫码登录 + CDP 检测复用)。

    - **定点重登**(`account_id` 非空):只更新这一行,并校验归属 —— 账号池里
      "救活某个具体号"必须走这条,否则同平台多号会互相覆盖。
    - 未指定账号:该平台只有 1 个号 → 更新它(兼容旧流程);0 个 → 新建;
      多个 → **新建**(这是"再加一个号",不是"重登某一个")。

    更新一律走唯一出口 `credential_history.apply_credentials_update` ——
    覆盖前把旧密文压进 extra 的有界历史,使这一步可回滚。
    """
    from ..core.db import get_db_conn
    from .publish.credentials_crypto import encrypt

    encrypted = encrypt(credentials_dict)
    display_name = f"{platform_name}(扫码登录 {time.strftime('%Y-%m-%d %H:%M:%S')})"

    conn = await get_db_conn()
    try:
        if account_id is not None:
            target = await conn.fetchrow(
                "SELECT id FROM publish_accounts WHERE id=$1 AND user_id=$2 AND platform=$3",
                account_id, user_id, platform,
            )
            if not target:
                raise ValueError(f"账号不存在或不属于当前用户: {account_id}")
            await apply_credentials_update(
                conn, int(target["id"]), encrypted,
                source_note=verify_msg,
                display_name=display_name,
                mark_verified=True,
            )
            logger.info(f"[scan_login] 定点重登账号 {target['id']}({platform})")
            return int(target["id"])

        rows = await conn.fetch(
            "SELECT id FROM publish_accounts WHERE user_id=$1 AND platform=$2 ORDER BY id",
            user_id, platform,
        )
        if rows and len(rows) == 1:
            await apply_credentials_update(
                conn, int(rows[0]["id"]), encrypted,
                source_note=verify_msg,
                display_name=display_name,
                mark_verified=True,
            )
            logger.info(f"[scan_login] 更新账号 {rows[0]['id']}({platform})")
            return int(rows[0]["id"])
        new_id = await conn.fetchval(
            """INSERT INTO publish_accounts(user_id, platform, display_name, credentials_enc, status, last_verified_at, last_verify_msg)
               VALUES($1, $2, $3, $4, 'active', NOW(), $5) RETURNING id""",
            user_id, platform, display_name, encrypted, verify_msg,
        )
        logger.info(
            f"[scan_login] 创建账号 {new_id}({platform});该平台已有 {len(rows)} 个号,按新增处理"
        )
        return int(new_id)
    finally:
        await conn.close()


async def _existing_account_row(user_id: str, platform: str) -> dict[str, Any] | None:
    """该 (user, platform) 里**已有非空凭据**的那一行(取 `id`);没有 ⇒ None。

    同一个出口同时喂两件事,所以只许有一份:
    ① 「覆盖是不是破坏性动作」—— 有这一行才有可毁掉的东西;
    ② 「这一趟校验该用哪个身份锚点」—— 适配器拿 `db_account_id` 算键,不拿它就退到
       「凭证首个值哈希」,而那正是"每次刷新换一张脸"的成因(见 anti_risk/account_identity.py)。
    两处各查一遍 SQL 必然漂开(本仓反复登记的"两处实现必漂移"),故旧版那个只回 bool 的
    `_existing_credentials_present` 被降级成它的投影并最终删掉。
    """
    from ..core.db import get_db_conn

    conn = await get_db_conn()
    try:
        row = await conn.fetchrow(
            """SELECT id FROM publish_accounts
               WHERE user_id=$1 AND platform=$2
                 AND credentials_enc IS NOT NULL AND length(credentials_enc) > 2
               ORDER BY id LIMIT 1""",
            user_id,
            platform,
        )
        return dict(row) if row else None
    finally:
        await conn.close()


def should_overwrite_existing_credentials(existing: bool, verified: bool | None) -> bool:
    """导入路径的唯一裁决点:**已有凭据时,只有"验过且通过"才授权覆盖**。

    判据不是"新值更好"(机器判不了),而是"这次动作有没有破坏性":
    - 库里没有凭据 ⇒ 落不落都是净新增,失败也照落并把真实结论写进 `last_verify_msg`;
    - 库里已有凭据 ⇒ 只有 `verified is True` 才覆盖。`False`(已证伪)与 `None`(判不出)
      都不授权 —— 工具坏了不构成"可以毁掉用户已有登录态"的许可。
      (2026-09-27 的真实代价:csdn id=12 的 38 字段旧集被 11 字段失效集换掉,旧集含
      `UserSecret` 而新集没有。当时密文**完全**无备份;同日补了「旧密文有界历史」那层余料
      那层有界余料 —— 但"事后能恢复"不是"事前可以盖"的理由,两道闸各自成立。)
    """
    if not existing:
        return True
    return verified is True


async def verify_login_candidate(
    platform: str,
    credentials: Mapping[str, str],
    db_account_id: int | str | None = None,
) -> tuple[bool | None, str]:
    """按当前适配器校验一份候选凭据 ⇒ `(结论, 说明)`,结论三态。

    - `True` 通过;
    - `False` **已证伪**(平台明确回了未登录/过期);
    - `None` **判不出**:没有适配器、Playwright 没装、或校验本身抛异常。
      这一档必须与 `False` 分开 —— 机器状态不是用户凭据的证据,拿它当"已证伪"会把
      一次可用导入判死;而破坏性动作(覆盖已有密文)只由 `True` 授权,所以两者都不覆盖。
    """
    from .publish.base_adapter import get_adapter
    from .publish.web_fallback import get_web_fallback

    adapter = get_adapter(platform)
    if adapter is None:
        return None, "无可用适配器,未做校验"
    creds = dict(credentials)
    # 与发布/体检/保活共用同一网页兜底选择器:开源中国等只存网页 cookie 的
    # 账号,原生 API 适配器会报 missing access_token,误杀有效浏览器登录态。
    verifier = get_web_fallback(platform, adapter, creds) or adapter
    # 行 id 是身份锚点:不注入,适配器就会退到「凭证首个值哈希」去起浏览器 ——
    # 那正是"每次刷新换一张脸"的成因,而校验本身就会起一次浏览器、落一次画像。
    verifier.db_account_id = db_account_id
    try:
        ok, msg = await verifier.verify_credentials(creds)
    except Exception as e:  # noqa: BLE001
        return None, f"校验不可用: {type(e).__name__}: {e}"
    text = str(msg or "")
    if not ok and "playwright" in text.lower():
        return None, f"依赖缺失,未做校验: {text}"
    return bool(ok), text


async def _save_account_async(task: ScanTask) -> None:
    """把扫码结果保存到后端账号(独立线程,不阻塞扫码任务)。"""
    try:
        credentials = dict(task.all_relevant_cookies)
        credentials.update(task.cookies)
        # 伪平台(如 toutiao_app)落库归并到真实平台,账号归属不分裂
        account_platform = _account_platform_of(task.platform)
        task.account_id = await _save_account_to_db(
            task.user_id,
            account_platform,
            credentials,
            PLATFORM_SCAN_CONFIG[account_platform]["name"],
            account_id=task.account_id,
        )
        # 账号落库拿到真实 id 后，把云端登录态从临时键 0 再写一份到该账号名下，
        # 下一次定点重登可直接按账号读取；失败只提示，不影响已保存的账号。
        if task.account_id is not None and getattr(task, "_session_cookies_snapshot", None):
            try:
                from .publish.login_profile_store import save_cookies_sync

                save_cookies_sync(
                    str(task.user_id), account_platform, int(task.account_id),
                    task._session_cookies_snapshot,
                )
            except Exception as snap_err:  # noqa: BLE001
                logger.info(f"[scan_login] 云端登录态按账号归档跳过: {snap_err}")
        # 账号池回池:扫码/重登成功必须同时翻 session_state,否则池取号仍判失效。
        try:
            from .publish import session_keeper
            await session_keeper.on_reauth_success(int(task.account_id))
        except Exception as hook_err:  # noqa: BLE001 —— 回池失败不能让扫码结果丢掉
            logger.warning(f"[scan_login] 回写会话状态失败(账号已保存): {hook_err}")
    except Exception as e:
        logger.exception(f"[scan_login] 保存账号失败:{e}")
    finally:
        # P2 修复(2026-08-06): account_id 更新后同步到 Redis,前端可查询到关联账号
        _persist_task(task)


async def detect_login_from_profile(platform: str, user_id: str) -> dict[str, Any]:
    """从项目自有浏览器(智汇AI内置浏览器)检测登录态并保存账号。

    2026-12-24 起不再查找系统 Chrome/Edge、不再复制或读取外部浏览器 profile;
    直接读取内置浏览器现役 Cookie(用户在桌面端内置浏览器登录平台即可检测)。
    返回结构对齐 CDP 检测:{"detected","cookies_count","account_id","error",...},
    额外带 profile_available(是否成功读到内置浏览器登录态)。
    """
    if platform not in PLATFORM_SCAN_CONFIG:
        return {
            "detected": False, "cookies_count": 0, "account_id": None,
            "error": f"不支持的平台: {platform}", "profile_available": False,
        }

    from .browser_hub import _domain_suffix, hub
    from .own_browser import OwnBrowserUnavailable, ensure_reachable

    config = PLATFORM_SCAN_CONFIG[platform]
    try:
        ensure_reachable()
    except OwnBrowserUnavailable as e:
        return {
            "detected": False, "cookies_count": 0, "account_id": None,
            "error": str(e), "profile_available": False,
        }

    domain = _domain_suffix(config["login_url"])
    try:
        values, domains = await hub.read_profile_cookies_with_domains()
    except Exception as e:  # noqa: BLE001 — 读取失败按"没读到"处理,前端继续轮询
        logger.warning(f"[scan_login] 读取内置浏览器登录态失败: {e}")
        values, domains = {}, {}
    if not values:
        return {
            "detected": False, "cookies_count": 0, "account_id": None, "error": None,
            "profile_available": False, "cookie_names": [],
            "success_cookies": config["success_cookies"],
        }
    clean_domain = domain.lstrip(".")
    # 2026-12-29:Google 账号登录 cookie(SID/SAPISID 等)种在 .google.com,而 YouTube 的
    # login_url 域名是 accounts.google.com —— 只按登录页后缀筛会把已登录的内置浏览器
    # 误判成"没登录"(实测内置浏览器已开 YouTube Studio,detect-from-profile 仍 False)。
    allowed_domains = {clean_domain}
    if platform == "youtube":
        allowed_domains.update({"google.com", "youtube.com"})
    names = {
        name for name, dom in domains.items()
        if any(
            str(dom).lstrip(".") == d or str(dom).lstrip(".").endswith("." + d)
            for d in allowed_domains
        )
    }
    if not names:
        # 读到了内置浏览器 Cookie,但该域名下没有 Cookie → 该平台确实还没登录
        return {
            "detected": False, "cookies_count": 0, "account_id": None, "error": None,
            "profile_available": True, "cookie_names": [],
            "success_cookies": config["success_cookies"],
        }

    hit_by_name = _cookie_hits(config, dict.fromkeys(names, "1"), min_len=0)
    if not hit_by_name:
        return {
            "detected": False, "cookies_count": 0, "account_id": None, "error": None,
            "profile_available": True, "cookie_names": sorted(names),
            "success_cookies": config["success_cookies"],
        }

    cookies, cookie_domains = values, domains
    cookies_dict = {k: v for k, v in cookies.items() if v}
    # 按平台归属先筛再判:整浏览器 jar 里"名字像"的 cookie 不等于"这一站的登录态"
    # (2026-09-27 实测:旧写法只按 5 个名字子串剔统计项,导致 533 字段混包整包落库)。
    filter_result = filter_platform_cookies(
        platform=platform,
        cookies=cookies_dict,
        domains_by_name=cookie_domains,
        login_cookie_patterns=config["success_cookies"],
    )
    cookies_dict = filter_result.kept
    # 名称级检测已通过,这里的值直接来自真实浏览器 → min_len=1 即可(不要求长度 ≥5)
    hit = _cookie_hits(config, cookies_dict, min_len=1)
    if not hit:
        return {
            "detected": False, "cookies_count": len(cookies_dict), "account_id": None,
            "error": (
                "读到的登录 cookie 不在本平台域名下(可能命中的是别的站同名 cookie),"
                "请在该站已登录的浏览器里重试或改走扫码登录"
            ),
            "profile_available": True,
            "dropped_by_domain": len(filter_result.dropped),
        }

    # cookies_dict 在上面已经按平台归属筛过(filter_platform_cookies 的 kept 集),
    # 这里不得再套一层"名字黑名单" —— 那是把已被证伪的口径再抄一遍。
    # 2026-12-29:Google/YouTube 等跨域登录态依赖完整 cookie 域(实测 SID 在 .google.com、
    # LOGIN_INFO 在 .youtube.com),只传扁平 name→value 时校验会把域猜错、误判成"登录态已过期"
    # 而拒绝覆盖。这里把内置浏览器原始条目里的完整字段打包进 __cookie_jar__，校验与落库共用。
    try:
        raw_entries = await hub.read_profile_cookie_entries()
    except Exception:
        raw_entries = []
    kept_names = set(cookies_dict.keys())
    jar = [
        {k: c.get(k) for k in ("name", "value", "domain", "path", "expires", "httpOnly", "secure", "sameSite")}
        for c in raw_entries
        if str(c.get("name") or "") in kept_names and c.get("value")
    ]
    if jar:
        cookies_dict = dict(cookies_dict)
        cookies_dict["__cookie_jar__"] = jar  # type: ignore[assignment]
    all_relevant = cookies_dict

    # 先验后写:库里已有凭据时,一份**没通过校验**的候选集不得覆盖它。
    # 立因(2026-09-27 真实代价):本函数旧顺序是"筛完直接 upsert,再让人去 verify",
    # 于是用户 Chrome 里那份**已过期**的画像 cookie 集把 csdn id=12 仍可连通(verify=True,
    # 'connected as lichunchuan1')的 38 字段密文换成了 11 字段失效集 —— 密文无备份、不可回滚,
    # 且账面还写着 '扫码登录成功'。"探测到名字齐"不等于"登录态可用",覆盖是破坏性动作。
    # 一次读取喂两件事(锚点 + 是否破坏性)—— 查两遍就是在两把尺子之间留竞态窗口。
    existing_row = await _existing_account_row(user_id, platform)
    verify_ok, verify_note = await verify_login_candidate(
        platform, all_relevant, (existing_row or {}).get("id")
    )
    if not should_overwrite_existing_credentials(existing_row is not None, verify_ok):
        return {
            "detected": False, "cookies_count": len(cookies_dict), "account_id": None,
            "error": (
                f"候选登录态校验未通过({verify_note or '无可用适配器,无法校验'}),"
                "而库里已有一份凭据 ⇒ **拒绝覆盖**,原凭据与账面状态一字未动;"
                "请在该站浏览器里重新登录或改走扫码登录"
            ),
            "profile_available": True,
            "dropped_by_domain": len(filter_result.dropped),
            "existing_kept": True,
        }
    if verify_ok:
        msg_to_store = "画像导入并校验通过"
    elif verify_ok is None:
        msg_to_store = "画像导入:无可用适配器,未校验"
    else:
        msg_to_store = f"画像导入(首建,校验未过): {verify_note}"
    try:
        account_id = await _save_account_to_db(
            user_id, platform, all_relevant, config["name"], verify_msg=msg_to_store
        )
    except Exception as e:  # noqa: BLE001
        logger.exception(f"[scan_login] 从用户浏览器保存账号失败:{e}")
        return {
            "detected": False, "cookies_count": len(cookies_dict), "account_id": None,
            "error": f"保存账号失败: {e}", "profile_available": True,
        }
    logger.info(
        f"[scan_login] 用户浏览器检测成功: platform={platform}, "
        f"account_id={account_id}, cookies={len(all_relevant)}, verified={verify_ok}"
    )
    # 与扫码登录成功路径一致:登录态随账号归档到云端,换机/本地文件丢失后仍可
    # 由云端快照恢复;归档失败只提示,不推翻已保存的账号。
    try:
        from .publish.login_profile_store import save_cookies_sync

        snapshot = [
            {
                "name": name,
                "value": value,
                "domain": cookie_domains.get(name, ""),
                "path": "/",
            }
            for name, value in all_relevant.items()
            if value and cookie_domains.get(name)
        ]
        if snapshot:
            save_cookies_sync(str(user_id), platform, int(account_id), snapshot)
    except Exception as snap_err:  # noqa: BLE001
        logger.info(f"[scan_login] 用户浏览器登录态云端归档跳过: {snap_err}")
    # 2026-12-29:与扫码登录成功路径一致——检测保存成功后把账号池会话状态翻回 healthy，
    # 否则 credentials 虽已更新、publish_session_state 仍停在 reauth_required 不会回池。
    try:
        from .publish import session_keeper

        await session_keeper.on_reauth_success(int(account_id))
    except Exception as hook_err:  # noqa: BLE001 —— 回池失败不能让检测结果丢掉
        logger.warning(f"[scan_login] 用户浏览器检测后回写会话状态失败(账号已保存): {hook_err}")
    return {
        "detected": True, "cookies_count": len(all_relevant), "account_id": account_id,
        "error": None, "profile_available": True, "matched": hit,
        "verified": verify_ok, "verify_msg": verify_note,
    }


async def detect_login_from_cdp_session(
    session_id: str,
    platform: str,
    user_id: str,
) -> dict[str, Any]:
    """从 BrowserHub CDP 会话检测登录态 + 保存账号(2026-07-31 新增,CDP 扫码登录模式)。

    供前端 WorkPanel CDP 扫码登录轮询调用:
    - 前端 createBrowserSession 打开平台登录页 → 用户在 WorkPanel CDP 画面里扫码
    - 前端每 3s 调本函数 → 检测 success_cookies → 命中则加密保存到 DB
    - 返回 detected=True 时前端关闭会话 + 刷新账号列表

    Returns:
        {"detected": bool, "cookies_count": int, "account_id": int|None, "error": str|None}
    """
    if platform not in PLATFORM_SCAN_CONFIG:
        return {"detected": False, "cookies_count": 0, "account_id": None,
                "error": f"不支持的平台: {platform}"}

    from .browser_hub import hub
    session = hub.get_session(session_id, user_id)
    if not session:
        return {"detected": False, "cookies_count": 0, "account_id": None,
                "error": "浏览器会话不存在或已关闭"}

    config = PLATFORM_SCAN_CONFIG[platform]
    # 2026-09-02:浏览器被用户手动关闭时 CDP 连接断开,返回明确 error 让前端终止轮询
    try:
        cookies = await session.get_cookies()
    except Exception:
        return {"detected": False, "cookies_count": 0, "account_id": None,
                "error": "浏览器已关闭,请重新发起扫码登录"}
    cookies_dict = {c["name"]: c["value"] for c in cookies if c.get("value")}

    # 2026-09-15:获取当前页面 URL(诊断 + URL 跳转兜底检测)
    current_url = ""
    try:
        current_url = await session.get_current_url()
    except Exception:
        pass

    # 2026-09-15 终审修复:people(JSESSIONID 为框架通用会话 cookie)需要 URL 双重确认,
    # 否则登录页一打开就会误报登录成功
    require_url_match = bool(config.get("require_url_match"))
    url_ok = _url_matches_success(config, current_url)

    # 主检测:success_cookies 命中(2026-09-16:改用 _cookie_hits,支持前缀通配)
    hit = _cookie_hits(config, cookies_dict)
    if hit and require_url_match and not url_ok:
        hit = []

    # 2026-09-15 修复:URL 跳转兜底检测(与 _run_scan_task 对齐)。
    # 场景:平台 cookie 名单过时/变更时,主检测永远不命中 → 永远无法保存账号。
    # 条件:URL 命中 success_url_pattern + 不在登录页 + 至少 1 个期望 cookie 存在(通配感知,min_len=0)。
    if not hit and url_ok:
        present = _cookie_hits(config, cookies_dict, min_len=0)
        if present:
            hit = present
            logger.info(f"[scan_login] CDP URL 兜底命中: platform={platform}, url={current_url}, cookies={hit}")

    if not hit:
        return {
            "detected": False, "cookies_count": len(cookies_dict),
            "account_id": None, "error": None,
            # 2026-09-15:诊断字段(未命中时返回,便于排查过时的 success_cookies 名单)
            "current_url": current_url,
            "cookie_names": sorted(cookies_dict.keys()),
            "success_cookies": config["success_cookies"],
        }

    # 命中 → 按平台归属筛(域名优先、名称兜底)后再落库,不再走"剔除统计类"的名字黑名单
    all_relevant = _collect_platform_relevant(platform, cookies_dict, cookies, config)
    try:
        account_id = await _save_account_to_db(
            user_id, platform, all_relevant, config["name"]
        )
        logger.info(
            f"[scan_login] CDP 检测成功: platform={platform}, "
            f"account_id={account_id}, cookies={len(all_relevant)}"
        )
        return {"detected": True, "cookies_count": len(all_relevant),
                "account_id": account_id, "error": None}
    except Exception as e:
        logger.exception(f"[scan_login] CDP 保存账号失败:{e}")
        return {"detected": False, "cookies_count": len(cookies_dict),
                "account_id": None, "error": f"保存账号失败: {e}"}


# ---------------------------------------------------------------------------
# 公共 API
# ---------------------------------------------------------------------------
def start_scan_task(
    user_id: str,
    platform: str,
    reuse_session: bool = True,
    account_id: int | None = None,
) -> ScanTask:
    """启动后台扫码登录任务(立即返回 task_id)。

    `account_id` 用于账号池里的"救活某个具体号":任务成功后只回写这一行。
    """
    _cleanup_expired_tasks()
    task = create_task(user_id, platform, reuse_session=reuse_session, account_id=account_id)
    thread = threading.Thread(
        target=_run_scan_task,
        args=(task,),
        daemon=True,
        name=f"scan-login-{task.task_id[:8]}",
    )
    task._thread = thread
    thread.start()
    return task


def cancel_scan_task(task_id: str) -> bool:
    """取消扫码任务。跨实例同样生效:更新 Redis 终态,创建侧线程轮询检测到 cancelled 后自行退出。"""
    task = get_task(task_id)
    if not task:
        return False
    if task.is_terminal():
        return False
    # 本实例若持有工作副本(线程句柄),触发线程立即停止
    local = _TASK_STORE.get_local(task_id)
    if local is not None:
        local._stop_event.set()
    task.status = "cancelled"
    task.message = "用户取消"
    task.completed_at = time.time()
    _persist_task(task)  # P2 修复(2026-08-06): 取消终态同步到 Redis(跨实例可见)
    return True


def get_qr_image(task_id: str) -> bytes | None:
    """获取二维码截图 PNG 字节(供 API 返回)。"""
    task = get_task(task_id)
    if not task or not task.qr_image_b64:
        return None
    return base64.b64decode(task.qr_image_b64)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
