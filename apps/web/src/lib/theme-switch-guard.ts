// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 主题切换零帧过渡守卫(2026-12-27 李总「0 帧也不应该出现」定规)。
 *
 * 病象:任何途径改 <html> 的 dark/light 类(包括 next-themes 之外的手动类切换、
 * 扩展脚本、桌面壳注入)时,带 transition-colors 的按钮会从旧主题底色向新主题底色
 * 过渡;在后台标签页、截图节流或 rAF 暂停环境下,过渡可停在首帧,表现为暗色页面里
 * 残留亮色白底按钮(文字已换色、底色没换,像没做暗色适配)。
 *
 * 根治:在 <head> 安装单一守卫,监听 <html class> 变化,在浏览器绘制前给根节点打
 * data-theme-switching;配套 theme-switch-guard.css 关闭该帧全页过渡,并立刻强制一次
 * 样式/布局落盘(getBoundingClientRect),让所有组件底色在过渡仍被禁用时原子提交到新主题
 * (内置浏览器/后台标签页 rAF 暂停时,不强制落盘会在摘除属性后从旧色启动过渡并冻结首帧,
 * 这仍是 0 帧残留白底按钮的根因);两帧后(80ms 兜底定时器)自动摘除,正常 hover 过渡恢复。
 * 即使主题切换来自非 next-themes 通道,也不存在任何 0 帧旧底色窗口。
 */
export const THEME_SWITCH_GUARD_SCRIPT = `(function(){try{var root=document.documentElement;if(!root||root.__ihuiThemeSwitchGuard)return;root.__ihuiThemeSwitchGuard=1;var timer=0;function release(){if(!timer)return;timer=0;root.removeAttribute('data-theme-switching');}function hold(){root.setAttribute('data-theme-switching','1');try{void root.getBoundingClientRect();}catch(e){}if(timer)clearTimeout(timer);timer=setTimeout(release,80);try{requestAnimationFrame(function(){requestAnimationFrame(release);});}catch(e){}}try{var obs=new MutationObserver(function(){hold();});obs.observe(root,{attributes:true,attributeFilter:['class']});}catch(e){}}catch(e){}})();`