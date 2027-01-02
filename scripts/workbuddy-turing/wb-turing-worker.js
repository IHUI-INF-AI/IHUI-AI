'use strict';
const fs = require('node:fs');
const RESULT = '__TURING_RESULT__';
function finish(obj) {
  process.stdout.write(RESULT + JSON.stringify(obj) + '\n');
}
(async () => {
  try {
    let cfg = {};
    try {
      cfg = JSON.parse(process.env.CODEBUDDY_TURING_WORKER_CONFIG || '{}');
    } catch {
      cfg = {};
    }
    const addonPath = cfg.addonPath || require('node:path').join(__dirname, 'native', 'turing-sdk', 'build', 'Release', 'turing_sdk.node');
    if (!fs.existsSync(addonPath)) {
      const err = new Error('native addon missing');
      err.code = 'ADDON_MISSING';
      throw err;
    }
    const binding = require(addonPath);
    const channelId = Number(cfg.channelId) > 0 ? Number(cfg.channelId) : 109144;
    const productName = String(cfg.productName || 'WorkBuddy');
    const productVersion = String(cfg.productVersion || '5.13.2');
    binding.configure(channelId, productName, productVersion);
    const timeoutMs = Number(cfg.requestTimeoutMs) > 0 ? Number(cfg.requestTimeoutMs) : 30000;
    const budgetMs = Number(cfg.budgetMs) > 0 ? Number(cfg.budgetMs) : Math.max(timeoutMs + 5000, 15000);
    const token = await Promise.race([
      binding.fetchDeviceToken({
        usingCachedMessage: true,
        includesOutdatedMessage: true,
        includesDeviceInfo: true,
        timeoutMs,
      }),
      new Promise((_, reject) =>
        setTimeout(() => {
          const err = new Error('token timeout');
          err.code = 'TIMEOUT';
          reject(err);
        }, budgetMs)
      ),
    ]);
    const value = typeof token === 'string' ? token.trim() : String(token || '').trim();
    if (!value) {
      const err = new Error('empty token');
      err.code = 'EMPTY_TOKEN';
      throw err;
    }
    finish({ ok: true, token: value });
  } catch (e) {
    finish({ ok: false, code: String((e && e.code) || (e && e.name) || 'ERROR'), message: String((e && e.message) || e).slice(0, 200) });
  }
})();
