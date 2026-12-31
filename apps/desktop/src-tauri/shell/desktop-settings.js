// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

(function () {
  'use strict';

  var previewMode = /(?:\?|&)preview=1(?:&|$)/.test(window.location.search);
  var DEFAULT_SHORTCUT = 'Ctrl+Alt+H';
  var DEFAULT_SCREENSHOT_SHORTCUT = 'Alt+A';
  var PREVIEW = {
    actionSpeed: 'balanced',
    pointerSpeed: 'standard',
    modelSpeed: 'default',
    hudCorner: 'left',
    hudShortcut: DEFAULT_SHORTCUT,
    screenshotShortcut: DEFAULT_SCREENSHOT_SHORTCUT,
    customInstructions: '跟我说中文，回答尽量简短；每次操作前先告诉我准备点哪里。',
    computerControlEnabled: true,
    watchDaemonEnabled: false
  };
  var SPEEDS = ['deliberate', 'balanced', 'fast'];
  var POINTER_SPEEDS = ['slow', 'standard', 'fast'];
  var MODEL_SPEEDS = ['default', 'fastest'];
  var CORNERS = ['center', 'left', 'right'];
  var state = {
    actionSpeed: 'balanced',
    pointerSpeed: 'standard',
    modelSpeed: 'default',
    hudCorner: 'center',
    hudShortcut: DEFAULT_SHORTCUT,
    screenshotShortcut: DEFAULT_SCREENSHOT_SHORTCUT,
    computerControlEnabled: true,
    watchDaemonEnabled: false
  };
  // 当前正在录制哪一个快捷键:null 表示没在录制。
  var capturing = null;

  var textarea = document.getElementById('custom-instructions');
  var counter = document.getElementById('counter');
  var statusEl = document.getElementById('status');
  var saveBtn = document.getElementById('save');
  var speedButtons = Array.prototype.slice.call(document.querySelectorAll('[data-speed]'));
  var pointerButtons = Array.prototype.slice.call(document.querySelectorAll('[data-pointer]'));
  var modelSpeedButtons = Array.prototype.slice.call(
    document.querySelectorAll('[data-model-speed]')
  );
  var cornerButtons = Array.prototype.slice.call(document.querySelectorAll('[data-corner]'));
  var computerControlButtons = Array.prototype.slice.call(
    document.querySelectorAll('[data-computer-control]')
  );
  var watchDaemonButtons = Array.prototype.slice.call(
    document.querySelectorAll('[data-watch-daemon]')
  );
  var shortcutButton = document.getElementById('shortcut-capture');
  var shortcutValue = document.getElementById('shortcut-value');
  var shortcutTip = document.getElementById('shortcut-tip');
  var screenshotShortcutButton = document.getElementById('screenshot-shortcut-capture');
  var screenshotShortcutValue = document.getElementById('screenshot-shortcut-value');
  var screenshotShortcutTip = document.getElementById('screenshot-shortcut-tip');

  function messageOf(err) {
    if (!err) return '未知错误';
    if (typeof err === 'string') return err;
    return String(err.message || err);
  }

  function setStatus(text, tone) {
    statusEl.textContent = text || '';
    statusEl.className = 'status' + (tone ? ' ' + tone : '');
  }

  function render() {
    speedButtons.forEach(function (btn) {
      var active = btn.getAttribute('data-speed') === state.actionSpeed;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
    pointerButtons.forEach(function (btn) {
      var active = btn.getAttribute('data-pointer') === state.pointerSpeed;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
    modelSpeedButtons.forEach(function (btn) {
      var active = btn.getAttribute('data-model-speed') === state.modelSpeed;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
    cornerButtons.forEach(function (btn) {
      var active = btn.getAttribute('data-corner') === state.hudCorner;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
    computerControlButtons.forEach(function (btn) {
      var active = (btn.getAttribute('data-computer-control') === 'true') === state.computerControlEnabled;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
    watchDaemonButtons.forEach(function (btn) {
      var active = (btn.getAttribute('data-watch-daemon') === 'true') === state.watchDaemonEnabled;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
    shortcutValue.textContent = capturing === 'hud' ? '按下新组合键…' : state.hudShortcut;
    shortcutTip.textContent = capturing === 'hud' ? 'Esc 取消' : '';
    shortcutButton.classList.toggle('capturing', capturing === 'hud');
    shortcutButton.setAttribute('aria-pressed', capturing === 'hud' ? 'true' : 'false');
    screenshotShortcutValue.textContent =
      capturing === 'screenshot' ? '按下新组合键…' : state.screenshotShortcut;
    screenshotShortcutTip.textContent = capturing === 'screenshot' ? 'Esc 取消' : '';
    screenshotShortcutButton.classList.toggle('capturing', capturing === 'screenshot');
    screenshotShortcutButton.setAttribute('aria-pressed', capturing === 'screenshot' ? 'true' : 'false');
    counter.textContent = textarea.value.length + ' / 1200';
  }

  function applySettings(data) {
    var s = data && typeof data === 'object' ? data : {};
    state.actionSpeed = SPEEDS.indexOf(s.actionSpeed) >= 0 ? s.actionSpeed : 'balanced';
    state.pointerSpeed = POINTER_SPEEDS.indexOf(s.pointerSpeed) >= 0 ? s.pointerSpeed : 'standard';
    state.modelSpeed = MODEL_SPEEDS.indexOf(s.modelSpeed) >= 0 ? s.modelSpeed : 'default';
    state.hudCorner = CORNERS.indexOf(s.hudCorner) >= 0 ? s.hudCorner : 'center';
    state.hudShortcut =
      typeof s.hudShortcut === 'string' && s.hudShortcut.trim() ? s.hudShortcut.trim() : DEFAULT_SHORTCUT;
    state.screenshotShortcut =
      typeof s.screenshotShortcut === 'string' && s.screenshotShortcut.trim()
        ? s.screenshotShortcut.trim()
        : DEFAULT_SCREENSHOT_SHORTCUT;
    state.computerControlEnabled = s.computerControlEnabled !== false;
    state.watchDaemonEnabled = s.watchDaemonEnabled === true;
    capturing = null;
    textarea.value = typeof s.customInstructions === 'string' ? s.customInstructions : '';
    render();
  }

  function normalizeShortcutEvent(event) {
    if (event.metaKey) return { error: '暂不支持 Win 键，请用 Ctrl 或 Alt' };
    var code = event.code || '';
    var key = event.key || '';
    if (
      /^(Control|Alt|Shift|Meta)/.test(code) ||
      key === 'Control' ||
      key === 'Alt' ||
      key === 'Shift' ||
      key === 'Meta'
    ) {
      return null;
    }
    var main = '';
    if (/^Key[A-Z]$/.test(code)) main = code.slice(3);
    else if (/^Digit[0-9]$/.test(code)) main = code.slice(5);
    else if (/^F([1-9]|1[0-9]|2[0-4])$/.test(code)) main = code;
    else if (/^[a-z0-9]$/i.test(key)) main = key.toUpperCase();
    else if (/^F([1-9]|1[0-9]|2[0-4])$/i.test(key)) main = key.toUpperCase();
    else return { error: '主键只支持字母、数字或 F1–F24' };
    if (!event.ctrlKey && !event.altKey) {
      return { error: '至少按住 Ctrl 或 Alt 再按主键' };
    }
    var parts = [];
    if (event.ctrlKey) parts.push('Ctrl');
    if (event.altKey) parts.push('Alt');
    if (event.shiftKey) parts.push('Shift');
    parts.push(main);
    return { value: parts.join('+') };
  }

  function invoke(cmd, args) {
    var internals = window.__TAURI_INTERNALS__;
    if (!internals || typeof internals.invoke !== 'function') {
      return Promise.reject(new Error('等待桌面端连接'));
    }
    return internals.invoke(cmd, args || {});
  }

  speedButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.actionSpeed = btn.getAttribute('data-speed');
      render();
      setStatus('', 'muted');
    });
  });
  pointerButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.pointerSpeed = btn.getAttribute('data-pointer');
      render();
      setStatus('', 'muted');
    });
  });
  modelSpeedButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.modelSpeed = btn.getAttribute('data-model-speed');
      render();
      setStatus('', 'muted');
    });
  });
  cornerButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.hudCorner = btn.getAttribute('data-corner');
      render();
      setStatus('', 'muted');
    });
  });
  computerControlButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.computerControlEnabled = btn.getAttribute('data-computer-control') === 'true';
      render();
      setStatus('', 'muted');
    });
  });
  watchDaemonButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.watchDaemonEnabled = btn.getAttribute('data-watch-daemon') === 'true';
      render();
      setStatus('', 'muted');
    });
  });
  textarea.addEventListener('input', function () {
    render();
    setStatus('', 'muted');
  });

  function toggleCapture(kind) {
    capturing = capturing === kind ? null : kind;
    render();
    if (capturing === 'hud') {
      setStatus('请按下新的快捷键组合（如 Ctrl+Alt+K）；按 Esc 取消', 'muted');
    } else if (capturing === 'screenshot') {
      setStatus(
        '请按下新的截屏快捷键（默认 Alt+A，例如 Alt+S；至少按住 Ctrl 或 Alt）；按 Esc 取消',
        'muted'
      );
    } else {
      setStatus('', 'muted');
    }
  }

  shortcutButton.addEventListener('click', function () {
    toggleCapture('hud');
  });
  screenshotShortcutButton.addEventListener('click', function () {
    toggleCapture('screenshot');
  });

  document.addEventListener('keydown', function (event) {
    if (!capturing) return;
    if (event.key === 'Escape' && !event.ctrlKey && !event.altKey && !event.metaKey) {
      event.preventDefault();
      event.stopPropagation();
      capturing = null;
      render();
      setStatus('已取消改键', 'muted');
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    var result = normalizeShortcutEvent(event);
    if (result === null) {
      setStatus('继续按住 Ctrl / Alt，再按主键', 'muted');
      return;
    }
    if (result.error) {
      setStatus(result.error, 'error');
      return;
    }
    var wasScreenshot = capturing === 'screenshot';
    if (wasScreenshot) state.screenshotShortcut = result.value;
    else state.hudShortcut = result.value;
    capturing = null;
    render();
    setStatus(
      '已记录' + (wasScreenshot ? '截屏快捷键 ' : ' ') + result.value + '，点击“保存设置”后生效',
      'muted'
    );
  });

  function persist() {
    if (previewMode) {
      setStatus('预览模式：页面样式验收，不写入本机设置', 'muted');
      return;
    }
    var text = textarea.value.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    var shortcutWarning = '';
    saveBtn.disabled = true;
    setStatus('正在保存…', 'muted');
    invoke('desktop_hud_action', { action: 'speed:' + state.actionSpeed })
      .then(function () {
        return invoke('desktop_hud_action', { action: 'pointer:' + state.pointerSpeed });
      })
      .then(function () {
        return invoke('desktop_hud_action', { action: 'model-speed:' + state.modelSpeed });
      })
      .then(function () {
        return invoke('desktop_hud_action', { action: 'corner:' + state.hudCorner });
      })
      .then(function () {
        return invoke('desktop_hud_action', { action: 'shortcut:' + state.hudShortcut }).catch(function (err) {
          // 只给用户看中文原因，去掉底层热键库追加的英文调试尾巴（日志里仍保留完整错误）。
          shortcutWarning = messageOf(err).split(': HotKey')[0];
        });
      })
      .then(function () {
        // 截屏快捷键(默认 Alt+A)走同一个多路复用动作;被占用时同样只提示、不阻断其余设置保存。
        return invoke('desktop_hud_action', {
          action: 'screenshot-shortcut:' + state.screenshotShortcut
        }).catch(function (err) {
          var warning = messageOf(err).split(': HotKey')[0];
          shortcutWarning = shortcutWarning ? shortcutWarning + '；' + warning : warning;
        });
      })
      .then(function () {
        return invoke('desktop_hud_action', { action: 'instructions:' + text });
      })
      .then(function () {
        return invoke('desktop_xiaofang_settings_set_computer_control', {
          enabled: state.computerControlEnabled
        });
      })
      .then(function () {
        return invoke('desktop_hud_action', {
          action: state.watchDaemonEnabled ? 'watch-daemon:start' : 'watch-daemon:stop'
        });
      })
      .then(function () {
        return invoke('desktop_xiaofang_settings_get');
      })
      .then(function (data) {
        applySettings(data);
        if (shortcutWarning) {
          setStatus('其余设置已保存；快捷键未生效：' + shortcutWarning, 'error');
        } else {
          setStatus('已保存，立即生效', '');
        }
      })
      .catch(function (err) {
        setStatus('保存失败：' + messageOf(err), 'error');
      })
      .then(function () {
        saveBtn.disabled = false;
      });
  }

  saveBtn.addEventListener('click', persist);

  if (previewMode) {
    applySettings(PREVIEW);
    setStatus('预览模式：页面样式验收，不写入本机设置', 'muted');
    return;
  }

  invoke('desktop_xiaofang_settings_get')
    .then(function (data) {
      applySettings(data);
      setStatus('', 'muted');
    })
    .catch(function (err) {
      setStatus('读取设置失败：' + messageOf(err), 'error');
    });
})();
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
