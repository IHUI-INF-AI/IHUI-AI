// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 官方网厅保活页内执行脚本(从保活服务拆出,控制单文件体积)。
 * 仅在已登录的官方页面里运行,不读取/外传页面票据明文。
 */

export const MEDICAL_REFRESH_PATH = '/hsa-pss-pw/web/pw/forward/login/refresh'

export function buildMedicalRefreshExpression(timeoutMs: number): string {
  const cfg = JSON.stringify({ path: MEDICAL_REFRESH_PATH, timeoutMs })
  return `(async () => {
  const cfg = ${cfg};
  const text = (value) => (typeof value === 'string' || typeof value === 'number') ? String(value) : '';
  const record = (value) => value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  const readCookie = (name) => {
    for (const part of document.cookie.split(';')) {
      const item = part.trim();
      if (!item.startsWith(name + '=')) continue;
      let value = item.slice(name.length + 1);
      try { return decodeURIComponent(value); } catch (e) { return value; }
    }
    return '';
  };
  const writeCookie = (name, value) => {
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = name + '=' + encodeURIComponent(value) + '; path=/' + secure + '; SameSite=Lax';
  };
  const collectTokens = (value, depth) => {
    const out = { accessToken: '', refreshToken: '' };
    if (!value || depth > 4) return out;
    if (Array.isArray(value)) {
      for (const item of value) {
        const inner = collectTokens(item, depth + 1);
        if (!out.accessToken) out.accessToken = inner.accessToken;
        if (!out.refreshToken) out.refreshToken = inner.refreshToken;
      }
      return out;
    }
    const obj = record(value);
    if (!obj) return out;
    for (const key of Object.keys(obj)) {
      const normalized = key.toLowerCase().replace(/[^a-z]/g, '');
      const raw = obj[key];
      if (typeof raw === 'string' && raw.trim() && raw.length <= 4096) {
        if (!out.accessToken && normalized === 'accesstoken') out.accessToken = raw.trim();
        if (!out.refreshToken && normalized === 'refreshtoken') out.refreshToken = raw.trim();
      } else if (raw && typeof raw === 'object') {
        const inner = collectTokens(raw, depth + 1);
        if (!out.accessToken) out.accessToken = inner.accessToken;
        if (!out.refreshToken) out.refreshToken = inner.refreshToken;
      }
    }
    return out;
  };
  const codeOf = (body) => {
    const obj = record(body);
    if (!obj) return '';
    if (obj.code !== undefined && obj.code !== null) return text(obj.code).trim();
    const data = record(obj.data);
    return data && data.code !== undefined && data.code !== null ? text(data.code).trim() : '';
  };
  const successOf = (body) => {
    const obj = record(body);
    if (!obj) return false;
    if (String(obj.type || '').toLowerCase() === 'error') return false;
    if (obj.success === true) return true;
    const code = codeOf(obj);
    if (code === '0' || code === '200' || code === '0000' || code === '000000') return true;
    const data = record(obj.data);
    if (data) {
      if (String(data.type || '').toLowerCase() === 'error') return false;
      if (data.success === true) return true;
      const inner = text(data.code).trim();
      return inner === '0' || inner === '200' || inner === '0000' || inner === '000000';
    }
    return false;
  };
  const messageOf = (body) => {
    const obj = record(body);
    if (!obj) return '';
    return text(obj.message || obj.msg || obj.errorMsg || '').slice(0, 300);
  };
  const finishWithBody = (body, fallbackMessage) => {
    const ok = successOf(body);
    const code = codeOf(body);
    const message = messageOf(body) || (ok ? '医保登录票据已刷新' : fallbackMessage);
    if (!ok) return { ok: false, code, message };
    const tokens = collectTokens(body, 0);
    const beforeAccess = readCookie('service-mall-accesstoken');
    const beforeRefresh = readCookie('service-mall-refreshtoken');
    if (tokens.accessToken) writeCookie('service-mall-accesstoken', tokens.accessToken);
    if (tokens.refreshToken) writeCookie('service-mall-refreshtoken', tokens.refreshToken);
    const afterAccess = readCookie('service-mall-accesstoken');
    const afterRefresh = readCookie('service-mall-refreshtoken');
    return {
      ok: true,
      code,
      message,
      tokensApplied: (tokens.accessToken ? 1 : 0) + (tokens.refreshToken ? 1 : 0),
      accessChanged: Boolean(beforeAccess) && afterAccess !== beforeAccess,
      refreshChanged: Boolean(beforeRefresh) && afterRefresh !== beforeRefresh,
    };
  };

  const accessToken = readCookie('service-mall-accesstoken');
  const refreshToken = readCookie('service-mall-refreshtoken');
  if (!accessToken || !refreshToken) {
    return { ok: false, code: 'missing-token', message: '页面缺少医保刷新票据' };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
    let response;
    try {
      response = await fetch(cfg.path, {
        method: 'POST',
        credentials: 'include',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json', accessToken },
        body: JSON.stringify({ refreshToken }),
      });
    } finally {
      clearTimeout(timer);
    }
    const raw = await response.text();
    let parsed = null;
    try { parsed = JSON.parse(raw); } catch (e) {}
    if (record(parsed)) return finishWithBody(parsed, '医保登录票据刷新失败');
  } catch (e) {}

  try {
    const probe = (container, webpack5) => {
      let captured = null;
      try {
        const id = '__ihui_kp_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
        const factory = function(module, exports, require) { captured = require; };
        const modules = {};
        modules[id] = factory;
        if (webpack5) container.push([[id], modules, function() {}]);
        else container.push([[id], modules, [[id]]]);
      } catch (e) {}
      return captured;
    };
    let req = typeof window.__ihuiWebpackRequire === 'function' ? window.__ihuiWebpackRequire : null;
    if (!req && Array.isArray(window.webpackJsonp)) req = probe(window.webpackJsonp, false);
    if (!req) {
      for (const key of Object.keys(window)) {
        if (!/^webpackChunk/i.test(key)) continue;
        const container = window[key];
        if (container && typeof container.push === 'function') {
          req = probe(container, true);
          if (req) break;
        }
      }
    }
    if (!req) return { ok: false, code: 'no-bridge', message: '医保刷新接口返回异常且页面请求实例未就绪' };
    if (typeof window.__ihuiWebpackRequire !== 'function') window.__ihuiWebpackRequire = req;
    const mod = req('0d5e');
    const client = mod && (mod.a || mod.default || mod);
    if (!client || typeof client.post !== 'function') {
      return { ok: false, code: 'no-bridge', message: '医保刷新接口返回异常且页面请求实例不可用' };
    }
    const res = await client.post(cfg.path, { refreshToken }, { timeout: cfg.timeoutMs });
    const body = res && res.data !== undefined ? res.data : res;
    return finishWithBody(body, '医保登录票据刷新失败');
  } catch (e) {
    return { ok: false, code: 'error', message: '医保刷新请求异常' };
  }
})()`
}

export function buildHrssProbeExpression(timeoutMs: number): string {
  const cfg = JSON.stringify({ timeoutMs })
  return `(async () => {
  const cfg = ${cfg};
  try {
    const rootEl = document.querySelector('#app') || (document.body ? document.body.firstElementChild : null);
    const vm = rootEl && rootEl.__vue__;
    const base = (vm && (vm.Base || (vm.$root && vm.$root.Base))) || window.Base;
    if (!base || typeof base.sendRequest !== 'function') {
      return { ok: false, code: 'no-base', message: '人社页面请求能力尚未就绪' };
    }
    return await new Promise((resolve) => {
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      const timer = setTimeout(() => finish({ ok: false, code: 'timeout', message: '人社会话探活超时' }), cfg.timeoutMs);
      const text = (value) => (typeof value === 'string' || typeof value === 'number') ? String(value) : '';
      const checkPayload = {
        handleItemCode: '',
        handleItemName: '',
        channelId: '',
        contentId: '',
        path: 'personalServices',
        modelid: '',
        preAaz002: '',
      };
      try {
        base.sendRequest('/api/page/getH5Url.do', checkPayload, (res) => {
          clearTimeout(timer);
          const obj = res && typeof res === 'object' ? res : {};
          const result = obj.resultData && typeof obj.resultData === 'object' ? obj.resultData : null;
          const outerCode = obj.code !== undefined && obj.code !== null ? text(obj.code).trim() : '';
          const innerCode = result && result.code !== undefined && result.code !== null ? text(result.code).trim() : '';
          const code = innerCode || outerCode;
          const message = text(obj.message || obj.msg || (result && (result.message || result.msg)) || '').slice(0, 300);
          const okCodes = ['1', '200', '0000', '000000'];
          const ok = innerCode
            ? (innerCode !== '0' && okCodes.includes(innerCode))
            : (obj.success === true || obj.serviceSuccess === true) && (okCodes.includes(outerCode) || outerCode === '0');
          finish({ ok, code, message });
        }, (err) => {
          clearTimeout(timer);
          const obj = err && typeof err === 'object' ? err : {};
          finish({
            ok: false,
            code: text(obj.code || '').trim(),
            message: text(obj.message || obj.msg || '人社会话探活失败').slice(0, 300),
          });
        }, null);
      } catch (e) {
        clearTimeout(timer);
        finish({ ok: false, code: 'error', message: '人社探活调用异常' });
      }
    });
  } catch (e) {
    return { ok: false, code: 'error', message: '人社探活调用异常' };
  }
})()`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
