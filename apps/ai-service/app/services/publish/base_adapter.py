# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""多平台发布适配器基类。

定义统一的内容模型(PublishContent)、发布结果(PublishResult)
和所有平台适配器必须实现的接口(BasePlatformAdapter)。

设计原则:
1. 适配器只负责单平台发布逻辑,不处理调度/重试/通知(由 scheduler 统一编排)。
2. verify_credentials 必须真实调用平台 API 验证(不抛异常,返回 (ok, msg) 元组)。
3. publish 失败时返回 PublishResult(success=False, error_message=...),不抛异常。
4. 凭证通过 credentials_crypto 加密后存 DB,适配器拿到的是已解密的 dict。
"""
from __future__ import annotations

import logging
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any

logger = logging.getLogger(__name__)


@dataclass
class PublishResult:
    """单平台发布结果。

    success=True 时,published_url / platform_content_id 至少一个非空。
    success=False 时,error_message 必填。
    """

    success: bool
    platform: str
    published_url: str | None = None
    platform_content_id: str | None = None
    error_message: str | None = None
    duration_ms: int = 0
    payload: dict[str, Any] = field(default_factory=dict)
    # 结构化失败类型,供任务级 challenge/resume 使用;与 scheduler._classify_failure 对齐。
    error_kind: str | None = None
    challenge: dict[str, Any] | None = None


@dataclass
class PublishContent:
    """统一内容模型。

    format: 'md' | 'docx' | 'html' | 'pdf' | 'image' | 'video'
    text:   md / html 文本内容(md/docx/html/pdf 解析后会填充)
    file_path: docx/pdf/image/video 原始文件路径
    cover_path: 封面图(可选)
    html:   解析后的 HTML(供发布用,由 content_parser 填充)
    images: 内容中引用的图片路径列表(供上传到平台图床)
    """

    format: str
    title: str
    text: str | None = None
    file_path: str | None = None
    cover_path: str | None = None
    html: str | None = None
    images: list[str] = field(default_factory=list)
    extra: dict[str, Any] = field(default_factory=dict)


class BasePlatformAdapter(ABC):
    """平台适配器基类。

    每个平台适配器继承本类并实现 verify_credentials + publish。
    类属性 platform_id / platform_name / supported_formats / requires_credentials
    供路由层列出平台元数据。
    """

    platform_id: str = ""
    platform_name: str = ""
    supported_formats: list[str] = []  # ['md', 'html', 'docx', 'pdf', 'image', 'video']
    requires_credentials: list[str] = []  # ['token'] / ['app_id', 'app_secret'] / ['cookie']
    needs_browser: bool = False  # Playwright 适配器为 True
    #: publish_accounts 行 id —— 反风控身份键的稳定锚点,由调度器/验证入口在取到适配器后显式赋值。
    #: 适配器实例由 get_adapter() 每次新建(非单例),所以这是调用级状态,不会跨任务串号。
    db_account_id: int | str | None = None

    def account_identity(self, credentials: dict[str, Any]) -> str:
        """该账号跨会话恒定的反风控身份键(唯一出口,禁止在端内另算一份)。"""
        from .anti_risk.account_identity import resolve_account_id

        return resolve_account_id(self.platform_id, credentials, self.db_account_id)

    @abstractmethod
    async def verify_credentials(self, credentials: dict[str, Any]) -> tuple[bool, str]:
        """验证凭证是否有效。

        Returns:
            (是否有效, 结果信息/错误信息)
        """

    @abstractmethod
    async def publish(
        self,
        content: PublishContent,
        credentials: dict[str, Any],
        platform_config: dict[str, Any],
    ) -> PublishResult:
        """发布内容到平台。

        Args:
            content: 已解析的统一内容模型(html 字段已由 content_parser 填充)
            credentials: 已解密的凭证 dict
            platform_config: 平台特定配置(如分类、标签、可见性)

        Returns:
            PublishResult(success=True/False, ...)
        """


def list_all_adapter_classes() -> list[type[BasePlatformAdapter]]:
    """枚举所有已注册的适配器类(供 /platforms 端点使用)。

    通过延迟 import 避免循环依赖,且 Playwright 适配器 import 失败时跳过。
    共 36 个平台适配器(7 HTTP API + 4 友好 API + 6 六大号 + 2 视频 + 5 Playwright + 12 SEO/GEO 第二批)。
    """
    classes: list[type[BasePlatformAdapter]] = []

    # 第一批:HTTP API 适配器(真实可调通,不涉风控)
    from .adapters.bilibili import BilibiliAdapter
    from .adapters.douyin import DouyinAdapter
    from .adapters.kuaishou import KuaishouAdapter
    from .adapters.toutiao import ToutiaoAdapter
    from .adapters.wechat import WechatAdapter
    from .adapters.weibo import WeiboAdapter
    from .adapters.youtube import YouTubeAdapter

    # 2026-12-05 机主定案:Medium / WordPress 两个平台整体移除(不是停用)。
    # 理由(实测口径):Medium 有付费墙、AI 爬虫抓不到全文,且 2023 年 Google
    # 有用内容更新后流量腰斩;wordpress.com 免费二级域名权重低,自建站是独立项目。
    # 两者在中文 AI 搜索里几乎不被引用,对当前内容分发是零收益。
    # 三个适配器文件(medium.py / wordpress.py / wordpress_web.py)与全部引用点已删除,
    # 数据库 publish_accounts 里对应两条账号记录也已物理删除。
    classes.extend([
        YouTubeAdapter, BilibiliAdapter, WechatAdapter, ToutiaoAdapter,
        DouyinAdapter, KuaishouAdapter, WeiboAdapter,
    ])

    # 第二批:友好 API 平台(HTTP API,不涉风控)
    from .adapters.cnblogs import CnblogsAdapter
    from .adapters.jianshu import JianshuAdapter
    from .adapters.oschina import OschinaAdapter
    from .adapters.segmentfault import SegmentfaultAdapter

    classes.extend([CnblogsAdapter, SegmentfaultAdapter, OschinaAdapter, JianshuAdapter])

    # 第三批:六大号平台(Playwright + 反风控五层防线)
    from .adapters.baijiahao import BaijiahaoAdapter
    from .adapters.dayihao import DayihaoAdapter
    from .adapters.netease import NeteaseAdapter
    from .adapters.qq import QqAdapter
    from .adapters.sina import SinaAdapter
    from .adapters.sohu import SohuAdapter

    classes.extend([
        BaijiahaoAdapter, QqAdapter, DayihaoAdapter,
        NeteaseAdapter, SohuAdapter, SinaAdapter,
    ])

    # 视频平台(Playwright + 反风控)
    from .adapters.haokan import HaokanAdapter
    from .adapters.xigua import XiguaAdapter

    classes.extend([XiguaAdapter, HaokanAdapter])

    # 其他 Playwright 适配器(import 失败说明环境缺依赖,跳过注册)
    # 注:36kr 模块名以数字开头,非合法标识符,必须走 __import__ 字符串导入。
    for mod_name, cls_name in [
        ("zhihu", "ZhihuAdapter"),
        ("csdn", "CsdnAdapter"),
        ("juejin", "JuejinAdapter"),
        ("xiaohongshu", "XiaohongshuAdapter"),
        ("shipinhao", "ShipinhaoAdapter"),
        # 第四批:SEO/GEO 高权重平台第二批(2026-07-31 立)
        ("baidu_zhidao", "BaiduZhidaoAdapter"),
        ("baidu_tieba", "BaiduTiebaAdapter"),
        ("douban", "DoubanAdapter"),
        ("36kr", "Kr36Adapter"),
        ("huxiu", "HuxiuAdapter"),
        ("tmtmedia", "TmtmediaAdapter"),
        ("acfun", "AcfunAdapter"),
        ("lofter", "LofterAdapter"),
        ("zhihu_daily", "ZhihuDailyAdapter"),
        ("people", "PeopleAdapter"),
        ("china_news", "ChinaNewsAdapter"),
        ("hupu", "HupuAdapter"),
    ]:
        try:
            mod = __import__(f"app.services.publish.adapters.{mod_name}", fromlist=[cls_name])
            cls = getattr(mod, cls_name)
            classes.append(cls)
        except Exception as e:
            logger.debug("base_adapter.list_all_adapter_classes 加载适配器 %s 失败(可能缺依赖): %s", mod_name, e, exc_info=True)
            continue

    return classes


def get_adapter(platform_id: str) -> BasePlatformAdapter | None:
    """按 platform_id 获取适配器实例。未找到返回 None。"""
    for cls in list_all_adapter_classes():
        if cls.platform_id == platform_id:
            try:
                return cls()
            except Exception as e:
                logger.warning("base_adapter.get_adapter 实例化适配器 %s 失败: %s", platform_id, e, exc_info=True)
                return None
    return None
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
