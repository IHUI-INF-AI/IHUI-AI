// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 停靠内置浏览器的广告与跟踪请求拦截规则。
//!
//! 这里只做纯规则判定（好测、可跨平台编译）；真正的 WebView2 事件挂载在
//! `embedded_browser_dock::install_dock_adblock`。规则按主机名后缀匹配：
//! `doubleclick.net` 同时命中 `ad.doubleclick.net`，但不会误伤
//! `notdoubleclick.net` 这种仅是字符串后缀的普通站点。

/// 常见广告、统计与跟踪网络域名（按主机名后缀匹配）。
const BLOCKED_DOMAINS: &[&str] = &[
    // Google 广告与统计
    "doubleclick.net",
    "googlesyndication.com",
    "googleadservices.com",
    "googletagservices.com",
    "adservice.google.com",
    "adservices.google.com",
    "google-analytics.com",
    "googletagmanager.com",
    "2mdn.net",
    // 国际广告交易 / 追踪
    "adnxs.com",
    "adsrvr.org",
    "amazon-adsystem.com",
    "advertising.com",
    "adroll.com",
    "bidswitch.net",
    "casalemedia.com",
    "contextweb.com",
    "criteo.com",
    "criteo.net",
    "crwdcntrl.net",
    "demdex.net",
    "everesttech.net",
    "exelator.com",
    "indexww.com",
    "mathtag.com",
    "mgid.com",
    "moatads.com",
    "openx.net",
    "outbrain.com",
    "pubmatic.com",
    "revcontent.com",
    "rlcdn.com",
    "rubiconproject.com",
    "sharethrough.com",
    "spotxchange.com",
    "taboola.com",
    "teads.tv",
    "tremorhub.com",
    "yieldmo.com",
    "zemanta.com",
    // 统计 / 会话回放
    "scorecardresearch.com",
    "quantserve.com",
    "quantcount.com",
    "hotjar.com",
    "fullstory.com",
    "mouseflow.com",
    "mixpanel.com",
    "amplitude.com",
    "segment.io",
    "segment.com",
    "appsflyer.com",
    "adjust.com",
    "kochava.com",
    "statcounter.com",
    "histats.com",
    "addthis.com",
    "cnzz.com",
    "umeng.com",
    "51.la",
    "51yes.com",
    // 国内广告联盟
    "pos.baidu.com",
    "cpro.baidustatic.com",
    "hm.baidu.com",
    "eclick.baidu.com",
    "online.baidu.com",
    "atanx.alicdn.com",
    "mmstat.com",
    "gdt.qq.com",
    "pangle.io",
    "pangolin-sdk-toutiao.com",
    "propellerads.com",
    "popads.net",
    "adcash.com",
    "exoclick.com",
];

/// 主机名是否命中拦截名单（精确匹配或子域名后缀匹配）。
pub fn is_blocked_host(host: &str) -> bool {
    let host = host.trim().trim_end_matches('.').to_ascii_lowercase();
    if host.is_empty() {
        return false;
    }
    BLOCKED_DOMAINS.iter().any(|blocked| {
        host == *blocked
            || (host.len() > blocked.len()
                && host.ends_with(*blocked)
                && host.as_bytes()[host.len() - blocked.len() - 1] == b'.')
    })
}

/// 是否应当拦截这个请求地址。只处理 http/https/ws/wss，页面内 `data:` 等不碰。
pub fn should_block_url(raw_url: &str) -> bool {
    let Ok(parsed) = tauri::Url::parse(raw_url) else {
        return false;
    };
    if !matches!(parsed.scheme(), "http" | "https" | "ws" | "wss") {
        return false;
    }
    parsed.host_str().map(is_blocked_host).unwrap_or(false)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blocks_exact_and_subdomain_hosts() {
        assert!(is_blocked_host("doubleclick.net"));
        assert!(is_blocked_host("ad.doubleclick.net"));
        assert!(is_blocked_host("PAGEAD2.GOOGLESYNDICATION.COM."));
        assert!(is_blocked_host("hm.baidu.com"));
    }

    #[test]
    fn does_not_block_lookalike_or_normal_hosts() {
        assert!(!is_blocked_host("notdoubleclick.net"));
        assert!(!is_blocked_host("doubleclick.net.example.com"));
        assert!(!is_blocked_host("www.baidu.com"));
        assert!(!is_blocked_host("aizhs.top"));
        assert!(!is_blocked_host(""));
    }

    #[test]
    fn blocks_only_network_requests_to_blocked_hosts() {
        assert!(should_block_url("https://ad.doubleclick.net/ddm/ad?x=1"));
        assert!(should_block_url("http://pos.baidu.com/pos.php"));
        assert!(should_block_url("wss://hm.baidu.com/hm.js"));
        assert!(!should_block_url("https://aizhs.top/ads/landing"));
        assert!(!should_block_url("https://example.com/page?ref=doubleclick.net"));
        assert!(!should_block_url("data:text/html,<h1>hi</h1>"));
        assert!(!should_block_url("about:blank"));
    }
}