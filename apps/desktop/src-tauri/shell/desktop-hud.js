// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


/**
 * 桌面协作条 HUD 页面脚本(平台独占:Windows 桌面端)。
 *
 * 与 Web 端实时语音的关系:
 *   - Web 端 `useRealtimeVoice` 经 IPC 把状态/音量写进 Rust `desktop_hud_window` 的 HudState;
 *   - HUD 页面只读 `desktop_hud_status`(10Hz 轮询),不直接连语音服务、不重复实现语音协议;
 *   - 急停/恢复复用 `desktop_computer` 的真实安全态,按钮只发动作、不自己假造状态。
 */
(function () {
  'use strict';

  var VOICE_ACTIVE = { connecting: true, listening: true, thinking: true, speaking: true, error: true };
  var VOICE_TEXT_READY = { listening: true, thinking: true, speaking: true };
  var MODE_LABELS = {
    standard: '标准',
    step_confirm: '逐步确认',
    dry_run: '预演',
    guide: '仅指引'
  };
  var MODE_ORDER = ['standard', 'step_confirm', 'dry_run', 'guide'];
  var SPEED_ORDER = ['deliberate', 'balanced', 'fast'];
  var SPEED_LABELS = { deliberate: '慢速', balanced: '均衡', fast: '快速' };
  var BAR_WEIGHTS = [0.32, 0.55, 0.78, 0.94, 1, 0.9, 0.72, 0.5, 0.3];

  var hud = document.getElementById('hud');
  var peekSurface = document.getElementById('peek-surface');
  var stateLabel = document.getElementById('state-label');
  var stateSub = document.getElementById('state-sub');
  var modeChip = document.getElementById('mode-chip');
  var speedChip = document.getElementById('speed-chip');
  var waveEl = document.getElementById('wave');
  var orbRing = document.getElementById('orb-ring');
  var orbCore = document.getElementById('orb-core');
  var btnStop = document.getElementById('btn-stop');
  var btnWake = document.getElementById('btn-wake');
  var btnResume = document.getElementById('btn-resume');
  var btnClose = document.getElementById('btn-close');
  var btnTimeline = document.getElementById('btn-timeline');
  var btnStats = document.getElementById('btn-stats');
  var btnSettings = document.getElementById('btn-settings');
  var btnCommand = document.getElementById('btn-command');
  var btnMute = document.getElementById('btn-mute');
  var commandInput = document.getElementById('command-input');
  var commandPrompt = document.getElementById('command-prompt');
  var btnCommandVoice = document.getElementById('command-voice');
  var btnCommandDraft = document.getElementById('command-draft');

  var bars = BAR_WEIGHTS.map(function (weight) {
    var bar = document.createElement('span');
    bar.className = 'bar';
    bar.dataset.weight = String(weight);
    waveEl.appendChild(bar);
    return bar;
  });

  var snapshot = null;
  var currentPhase = 'idle';
  var smoothLevel = 0;
  var rafTick = 0;
  var previewCommand = /(?:\?|&)preview=command(?:&|$)/.test(window.location.search);
  var previewDraft = /(?:\?|&)preview=draft(?:&|$)/.test(window.location.search);
  var previewVoiceText = /(?:\?|&)preview=voice-text(?:&|$)/.test(window.location.search);
  var previewTyping = /(?:\?|&)preview=typing(?:&|$)/.test(window.location.search);
  var previewTypingIdle = /(?:\?|&)preview=typing-idle(?:&|$)/.test(window.location.search);
  var previewAsk = /(?:\?|&)preview=ask(?:&|$)/.test(window.location.search);
  var previewVoiceAction = /(?:\?|&)preview=voice-action(?:&|$)/.test(window.location.search);
  var previewVoiceFollowup = /(?:\?|&)preview=voice-followup(?:&|$)/.test(window.location.search);
  var previewPrivacy = /(?:\?|&)preview=privacy(?:&|$)/.test(window.location.search);
  var previewRollback = /(?:\?|&)preview=rollback(?:&|$)/.test(window.location.search);
  var previewLoop = /(?:\?|&)preview=loop(?:&|$)/.test(window.location.search);
  var previewPrivacyAction = /(?:\?|&)preview=privacy-action(?:&|$)/.test(window.location.search);
  var previewMismatch = /(?:\?|&)preview=mismatch(?:&|$)/.test(window.location.search);
  var previewWait = /(?:\?|&)preview=wait(?:&|$)/.test(window.location.search);
  var previewWaitControl = /(?:\?|&)preview=wait-control(?:&|$)/.test(window.location.search);
  var previewLaunch = /(?:\?|&)preview=launch(?:&|$)/.test(window.location.search);
  var previewActivate = /(?:\?|&)preview=activate(?:&|$)/.test(window.location.search);
  var previewModeChip = /(?:\?|&)preview=mode(?:&|$)/.test(window.location.search);
  var previewBargeIn = /(?:\?|&)preview=barge-in(?:&|$)/.test(window.location.search);
  var previewPaused = /(?:\?|&)preview=paused(?:&|$)/.test(window.location.search);
  var previewWatch = /(?:\?|&)preview=watch(?:&|$)/.test(window.location.search);
  var previewBackgroundWatch = /(?:\?|&)preview=background-watch(?:&|$)/.test(window.location.search);
  var previewMode = previewCommand || previewDraft || previewVoiceText || previewTyping || previewTypingIdle || previewAsk || previewVoiceAction || previewVoiceFollowup || previewPrivacy || previewPrivacyAction || previewRollback || previewLoop || previewMismatch || previewWait || previewWaitControl || previewLaunch || previewActivate || previewModeChip || previewBargeIn || previewPaused || previewWatch || previewBackgroundWatch || /(?:\?|&)preview=1(?:&|$)/.test(window.location.search);
  var commandBusy = false;
  var lastVoiceCommandSeq = 0;
  var voiceQuickBusy = false;
  var lastTypingMode = false;
  var DEFAULT_COMMAND_PLACEHOLDER = '打开记事本，然后输入 你好';

  function bridgeInvoke(cmd, args) {
    var internals = window.__TAURI_INTERNALS__;
    if (!internals || typeof internals.invoke !== 'function') {
      return Promise.reject(new Error('TAURI_INTERNALS_UNAVAILABLE'));
    }
    return internals.invoke(cmd, args || {});
  }

  // 悬停形变过渡:窗口从 36×36 方块展开到 580×72 协作条期间,过渡表层随窗口尺寸连续插值;
  // 这只负责形变期的视觉衔接,真正的协作条 UI 仍是下面这一个 .hud,不复制第二套。
  var PEEK_START_SIZE = 36;
  var PEEK_FULL_WIDTH = 580;
  var PEEK_FULL_HEIGHT = 72;
  // 起点配色对齐顶栏方块(浅色雾紫灰 / 深色深紫灰底色),终点收敛到真实协作条胶囊底色。
  var PEEK_LIGHT_TOP = [240, 235, 248];
  var PEEK_LIGHT_BOTTOM = [236, 230, 246];
  var PEEK_DARK_TOP = [50, 41, 66];
  var PEEK_DARK_BOTTOM = [48, 39, 63];
  var PEEK_END_TOP = [42, 46, 56];
  var PEEK_END_BOTTOM = [20, 23, 30];
  var PEEK_END_BORDER = [255, 255, 255];
  var PEEK_START_BORDER = [124, 58, 237];
  var peekTheme = 'light';
  var peekMorphActive = false;
  var peekBars = peekSurface ? peekSurface.querySelector('.peek-bars') : null;

  function mixChannel(from, to, t) {
    return Math.round(from + (to - from) * t);
  }

  function clamp01(value) {
    return value < 0 ? 0 : value > 1 ? 1 : value;
  }

  function mixRgb(from, to, t) {
    return [
      mixChannel(from[0], to[0], t),
      mixChannel(from[1], to[1], t),
      mixChannel(from[2], to[2], t)
    ];
  }

  function refreshPeekMorph(forcedProgress) {
    if (!peekMorphActive || !peekSurface) return;
    var width = window.innerWidth || PEEK_FULL_WIDTH;
    var height = window.innerHeight || PEEK_FULL_HEIGHT;
    var widthProgress = (width - PEEK_START_SIZE) / (PEEK_FULL_WIDTH - PEEK_START_SIZE);
    var heightProgress = (height - PEEK_START_SIZE) / (PEEK_FULL_HEIGHT - PEEK_START_SIZE);
    var progress = typeof forcedProgress === 'number'
      ? clamp01(forcedProgress)
      : clamp01(Math.min(widthProgress, heightProgress));
    var dark = peekTheme === 'dark';
    var startTop = dark ? PEEK_DARK_TOP : PEEK_LIGHT_TOP;
    var startBottom = dark ? PEEK_DARK_BOTTOM : PEEK_LIGHT_BOTTOM;
    var top = mixRgb(startTop, PEEK_END_TOP, progress);
    var bottom = mixRgb(startBottom, PEEK_END_BOTTOM, progress);
    var border = mixRgb(PEEK_START_BORDER, PEEK_END_BORDER, progress);
    var startAlpha = dark ? 0.24 : 0.16;
    var borderAlpha = startAlpha + (0.12 - startAlpha) * progress;
    var inset = 8 * progress;
    var radius = 6 + 22 * progress;
    peekSurface.style.inset = inset.toFixed(2) + 'px';
    peekSurface.style.borderRadius = radius.toFixed(2) + 'px';
    peekSurface.style.border = '1px solid rgba(' + border[0] + ', ' + border[1] + ', ' + border[2] + ', ' + borderAlpha.toFixed(3) + ')';
    peekSurface.style.background = 'linear-gradient(180deg, rgb(' + top[0] + ', ' + top[1] + ', ' + top[2] + ') 0%, rgb(' + bottom[0] + ', ' + bottom[1] + ', ' + bottom[2] + ') 100%)';
    peekSurface.style.boxShadow = progress < 0.5
      ? '0 1px 2px rgba(31, 25, 48, 0.12)'
      : '0 14px 38px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.16)';
    peekSurface.style.setProperty('--peek-bar-color', dark ? 'rgb(200, 173, 245)' : 'rgb(143, 107, 204)');
    if (peekBars) {
      peekBars.style.opacity = clamp01(1 - progress / 0.18).toFixed(3);
    }
    var hudOpacity = clamp01((progress - 0.34) / 0.46);
    var surfaceOpacity = 1 - clamp01((progress - 0.8) / 0.2);
    hud.style.opacity = hudOpacity.toFixed(3);
    peekSurface.style.opacity = surfaceOpacity.toFixed(3);
  }

  function setPeekMorph(active, forceStart, theme) {
    if (!peekSurface || !hud) return;
    if (active && (theme === 'dark' || theme === 'light')) peekTheme = theme;
    peekMorphActive = !!active;
    if (peekMorphActive) {
      document.body.dataset.peekTheme = peekTheme;
      document.body.classList.add('hud-peek-morph');
      peekSurface.style.display = 'block';
      // 刚展开时 WebView2 可能还没消化完窗口缩放,先强制按起点画一帧,避免用旧 580 宽度算成终态闪一下。
      refreshPeekMorph(forceStart === true ? 0 : undefined);
      return;
    }
    document.body.classList.remove('hud-peek-morph');
    peekSurface.style.display = 'none';
    peekSurface.style.opacity = '';
    hud.style.opacity = '';
  }

  // Rust 在展开/收起的第一时间用 eval 直接改写过渡态,不必等 100ms 轮询首帧。
  window.__ihuiPeekMorph = setPeekMorph;
  window.addEventListener('resize', refreshPeekMorph);

  /**
   * 语音直达本地口令:用户刚说的话若命中确定层口令,就地在 HUD 执行(仍走完整安全内核),
   * 并立刻通知主窗口打断本轮语音模型回复;没命中则什么都不做,照旧由模型回答。
   * 口令原文取自 Rust 记录的 voiceTranscript(仅 thinking 阶段),不读正在说的 AI 字幕。
   */
  function maybeRunVoiceQuickCommand(snap) {
    if (previewMode) return;
    var seq = snap && typeof snap.voiceCommandSeq === 'number' ? snap.voiceCommandSeq : 0;
    var text = snap && typeof snap.voiceTranscript === 'string' ? snap.voiceTranscript.trim() : '';
    if (!seq || seq === lastVoiceCommandSeq || !text || voiceQuickBusy) return;
    lastVoiceCommandSeq = seq;
    voiceQuickBusy = true;
    bridgeInvoke('desktop_quick_command_parse', { text: text }).then(
      function (parsed) {
        voiceQuickBusy = false;
        if (!parsed || !parsed.matched) return;
        // 先通知主窗口打断语音回复,再执行动作:避免模型多念一段"我做不到"盖过本地执行。
        bridgeInvoke('desktop_hud_voice_quick_match').catch(function () {});
        bridgeInvoke('desktop_quick_command_execute', { text: text }).then(
          function () { refresh(); },
          function (error) { console.warn('[desktop-hud] voice quick command failed', error); refresh(); }
        );
      },
      function () {
        voiceQuickBusy = false;
      }
    );
  }

  function derivePhase(snap) {
    var computer = (snap && snap.computer) || {};
    var voice = (snap && snap.voiceState) || 'idle';
    if (computer.stopped) return 'stopped';
    if (computer.userTaken) return 'takeover';
    if (computer.awaiting) return 'awaiting';
    // 语音持续看屏/显式后台看屏期间仍可能触发桌面动作:操作真正进行中优先显示“正在操作”，
    // 动作成功结束(inFlight=false 且 outcome=ok)立即回到看屏/后台看屏提示，不让“已完成”占满
    // 30 秒活性窗口把常驻看屏状态顶掉；失败/取消/等待确认等问题态仍优先显示，保证用户看得到。
    var keepWatchVisible = (voice === 'idle' && snap.backgroundWatching) || computer.watching;
    if (computer.active) {
      var completedOk = computer.inFlight === false && computer.lastOutcome === 'ok';
      if (!(keepWatchVisible && completedOk)) return 'working';
    }
    if (computer.watching) return 'watching';
    // 显式后台看屏但服务端尚未确认看屏(连接中/隐私界面自动暂停):仍用常驻的看屏外观,
    // 文案必须明确写“待命”,不能把未看屏显示成“后台看屏中”。
    if (voice === 'idle' && snap.backgroundWatching) return 'watching';
    if (voice === 'connecting') return 'connecting';
    if (voice === 'listening') return 'listening';
    if (voice === 'thinking') return 'thinking';
    if (voice === 'speaking') return 'speaking';
    if (voice === 'error') return 'error';
    return 'idle';
  }

  function withFocus(computer, text) {
    var focus = typeof computer.focusWindow === 'string' ? computer.focusWindow.trim() : '';
    return focus ? focus + ' · ' + text : text;
  }

  function copyFor(snap, phase) {
    var computer = (snap && snap.computer) || {};
    var voice = (snap && snap.voiceState) || 'idle';
    var caption = typeof (snap && snap.caption) === 'string' ? snap.caption.trim() : '';
    var modeText = MODE_LABELS[computer.mode] || '标准';
    var voiceActive = !!VOICE_ACTIVE[voice];
    switch (phase) {
      case 'stopped':
        return {
          label: '已急停',
          sub: voiceActive ? '已停 · 说“继续”或新指令' : '按回车或点「恢复」继续 · 开语音也可以说“继续”'
        };
      case 'takeover':
        return {
          label: '你已接管',
          sub: voiceActive ? '已暂停 · 说“继续”或新指令' : 'AI 已暂停，按回车或点「恢复」继续'
        };
      case 'awaiting': {
        var pending = typeof computer.pendingAction === 'string' ? computer.pendingAction.trim() : '';
        var secondsLeft = typeof computer.pendingSecondsLeft === 'number'
          ? Math.max(0, Math.round(computer.pendingSecondsLeft))
          : 0;
        return {
          label: secondsLeft > 0 ? '等你确认 ' + secondsLeft + ' 秒' : '等你确认',
          sub: pending ? withFocus(computer, '待确认：' + pending) : '本机安全确认框已弹出，请点“是”或“否”'
        };
      }
      case 'watching':
        if (voice === 'idle' && snap.backgroundWatching) {
          if (!computer.watching) {
            return { label: '后台看屏待命', sub: '未开麦 · 连接中或隐私界面已自动暂停' };
          }
          return {
            label: '后台看屏中',
            sub: withFocus(computer, '未开麦 · 在语音胶囊里可关闭')
          };
        }
        return { label: '正在看屏', sub: withFocus(computer, '说“别看了”停止') };
      case 'working': {
        var lastAction = typeof computer.lastAction === 'string' ? computer.lastAction.trim() : '';
        var outcome = computer.lastOutcome || '';
        var reason = typeof computer.lastReason === 'string' ? computer.lastReason.trim() : '';
        if (outcome === 'timed_out') {
          return { label: '没等到确认', sub: lastAction ? withFocus(computer, '未执行：' + lastAction) : reason || '20 秒没人操作，已自动取消' };
        }
        if (outcome === 'declined') {
          return { label: '已取消', sub: lastAction ? withFocus(computer, '未执行：' + lastAction) : reason || '你取消了这一步，没有执行' };
        }
        if (outcome === 'blocked') {
          return {
            label: '没有执行',
            sub: reason
              ? (reason.length > 16 ? withFocus(computer, reason) : reason)
              : lastAction
                ? withFocus(computer, '未执行：' + lastAction)
                : '当前模式不代操作'
          };
        }
        if (outcome === 'failed') {
          return { label: '操作没成功', sub: reason || lastAction || '这一步没做成，可以让我再试一次' };
        }
        if (outcome === 'ok' && computer.inFlight === false) {
          return {
            label: '已完成',
            sub: lastAction ? withFocus(computer, lastAction) : '这一步做完了'
          };
        }
        return {
          label: '正在操作电脑',
          sub: lastAction ? withFocus(computer, lastAction) : (voiceActive ? modeText + '模式 · 随时说“停”' : modeText + '模式 · 连按两次 Esc 急停')
        };
      }
      case 'connecting':
        return { label: '正在接通', sub: '正在把声音接上…' };
      case 'listening':
        return { label: '我在听', sub: caption ? '你说：' + caption : '直接说，说完我接着办' };
      case 'thinking':
        return {
          label: '我在想',
          sub: caption
            ? '可直接改口 · 你说：' + caption
            : '正在想 · 直接开口可以改口'
        };
      case 'speaking':
        return { label: '我在回答', sub: caption ? '我说：' + caption : '随时插话打断我' };
      case 'error':
        return { label: '语音出了点问题', sub: '检查一下麦克风或网络' };
      default:
        return { label: '待命', sub: '点麦克风对小方说话，或点键盘打字' };
    }
  }

  function applySnapshot(snap) {
    if (!snap || typeof snap !== 'object') return;
    snapshot = snap;
    setPeekMorph(snap.peek === true);
    var phase = derivePhase(snap);
    var computer = snap.computer || {};
    currentPhase = phase;
    maybeRunVoiceQuickCommand(snap);
    hud.dataset.phase = phase;
    hud.dataset.outcome = phase === 'working' && typeof computer.lastOutcome === 'string'
      ? computer.lastOutcome
      : '';
    var text = copyFor(snap, phase);
    var voiceActive = !!VOICE_ACTIVE[snap.voiceState || 'idle'];
    var canVoiceText = !!VOICE_TEXT_READY[snap.voiceState || 'idle'];
    var typingMode = !!snap.typingMode;
    var idleTyping = typingMode && !voiceActive;
    var modeShortcut = typeof snap.hudModeShortcut === 'string' && snap.hudModeShortcut
      ? snap.hudModeShortcut
      : 'Ctrl+Alt+D';
    if (typingMode !== lastTypingMode) {
      lastTypingMode = typingMode;
      setCommandOpen(typingMode);
      if (typingMode) {
        commandInput.placeholder = idleTyping ? '打字说一句，回车发给主助手' : '打字说一句，回车发送';
      } else {
        commandInput.placeholder = DEFAULT_COMMAND_PLACEHOLDER;
      }
    }
    if (typingMode) {
      text = idleTyping
        ? { label: '打字开场', sub: '输入任务回车发给主助手，' + modeShortcut + ' 收起' }
        : { label: '打字模式', sub: '直接打字回车发送，' + modeShortcut + ' 切回语音' };
    } else if (snap.muted && voiceActive) {
      if (phase === 'speaking') text = { label: text.label, sub: '已静音 · ' + text.sub };
      else text = { label: '已静音', sub: '麦克风已关闭，点麦克风按钮恢复' };
    }
    if (commandPrompt) commandPrompt.textContent = typingMode ? '打字' : '口令';
    btnCommand.setAttribute('aria-label', typingMode
      ? (idleTyping ? '收起打字框（' + modeShortcut + '）' : '收起打字框，切回语音（' + modeShortcut + '）')
      : '本地快捷口令 / 打字（' + modeShortcut + ' 切换语音与打字）');
    stateLabel.textContent = text.label;
    stateSub.textContent = text.sub;

    var speed = typeof snap.actionSpeed === 'string' && SPEED_LABELS[snap.actionSpeed]
      ? snap.actionSpeed
      : 'balanced';
    speedChip.textContent = SPEED_LABELS[speed];
    speedChip.setAttribute('aria-label', '当前操作速度：' + SPEED_LABELS[speed] + '，点击切换');
    btnMute.hidden = !voiceActive;
    btnMute.dataset.muted = snap.muted ? 'true' : 'false';
    btnMute.setAttribute('aria-pressed', snap.muted ? 'true' : 'false');
    btnMute.setAttribute('aria-label', snap.muted ? '已静音，点击取消静音' : '静音麦克风');
    btnCommandVoice.hidden = !voiceActive;
    btnCommandVoice.disabled = !canVoiceText;

    if (computer.enabled && MODE_LABELS[computer.mode]) {
      modeChip.hidden = false;
      modeChip.textContent = MODE_LABELS[computer.mode];
      modeChip.dataset.mode = computer.mode;
      modeChip.setAttribute('aria-label', '当前：' + MODE_LABELS[computer.mode] + '模式，点击切换');
    } else {
      modeChip.hidden = true;
    }

    var paused = phase === 'stopped' || phase === 'takeover';
    btnResume.hidden = !paused;
    btnStop.hidden = paused || pageIdle(phase, snap);
    var voiceIdle = (snap.voiceState || 'idle') === 'idle';
    btnWake.hidden = !(voiceIdle && !typingMode && !paused);
    btnWake.setAttribute('aria-label', '对小方说话，共享屏幕');
  }

  function pageIdle(phase, snap) {
    if (phase === 'idle') return true;
    // 语音连接中/出错也可以随时停,但「待命」不显示急停按钮。
    return false;
  }

  function isSettledOutcome(snap) {
    if (!snap || !snap.computer) return false;
    var outcome = snap.computer.lastOutcome;
    if (outcome === 'ok') return snap.computer.inFlight === false;
    return outcome === 'failed' || outcome === 'declined' || outcome === 'timed_out' || outcome === 'blocked';
  }

  function animateLevel() {
    var target = 0;
    if (snapshot) {
      var voice = snapshot.voiceState || 'idle';
      var volume = typeof snapshot.volume === 'number' ? snapshot.volume : 0;
      if (currentPhase === 'listening' || currentPhase === 'speaking') target = Math.max(0.08, volume);
      else if (currentPhase === 'thinking' || (currentPhase === 'working' && !isSettledOutcome(snapshot))) target = 0.34 + 0.18 * Math.sin(rafTick * 0.08);
      else if (currentPhase === 'connecting' || currentPhase === 'awaiting') target = 0.26;
      else if (currentPhase === 'stopped' || currentPhase === 'takeover' || currentPhase === 'error' || isSettledOutcome(snapshot)) target = 0.16;
    }
    smoothLevel += (target - smoothLevel) * 0.22;
    if (smoothLevel < 0.001) smoothLevel = 0;
  }

  function renderWave() {
    rafTick += 1;
    animateLevel();
    var animateTravel = (currentPhase === 'working' && !isSettledOutcome(snapshot)) || currentPhase === 'thinking' || currentPhase === 'connecting';
    for (var i = 0; i < bars.length; i += 1) {
      var weight = BAR_WEIGHTS[i];
      var travel = animateTravel ? 0.55 + 0.45 * Math.abs(Math.sin(rafTick * 0.09 + i * 0.72)) : 1;
      var energy = currentPhase === 'idle' ? 0 : smoothLevel * travel;
      var height = 4 + weight * energy * 22;
      bars[i].style.height = height.toFixed(1) + 'px';
      bars[i].style.opacity = String(0.45 + Math.min(0.55, energy * 0.9));
    }
    var pulse = currentPhase === 'idle' ? 1 : 1 + smoothLevel * 0.38;
    orbCore.style.transform = 'scale(' + pulse.toFixed(3) + ')';
    var ringScale = currentPhase === 'idle' ? 0.94 : 0.94 + smoothLevel * 0.26;
    orbRing.style.transform = 'scale(' + ringScale.toFixed(3) + ')';
    orbRing.style.opacity = String(currentPhase === 'idle' ? 0.2 : 0.28 + smoothLevel * 0.5);
  }

  function refresh() {
    if (previewMode) return;
    bridgeInvoke('desktop_hud_status')
      .then(applySnapshot)
      .catch(function () {
        /* 窗口刚创建时 IPC 可能尚未就绪,下一轮再取 */
      });
  }

  function fireAction(action) {
    if (previewMode) {
      if (action === 'resume') {
        applySnapshot({
          voiceState: 'listening',
          volume: 0.26,
          caption: '继续刚才的任务',
          computer: {
            enabled: true,
            mode: 'standard',
            active: false,
            stopped: false,
            userTaken: false
          }
        });
      }
      return;
    }
    bridgeInvoke('desktop_hud_action', { action: action })
      .then(applySnapshot)
      .catch(function (error) {
        console.warn('[desktop-hud] action failed', action, error);
      });
  }

  function setCommandOpen(open) {
    if (open) hud.dataset.command = 'open';
    else delete hud.dataset.command;
    btnCommand.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      window.setTimeout(function () {
        commandInput.focus();
        commandInput.select();
      }, 0);
    } else {
      commandInput.blur();
    }
  }

  /**
   * 退出打字模式(Windows 等价 Cmd+D 切回语音):收起输入框但保留未发送草稿,
   * 经既有 desktop_hud_action 的 typing:off 解除麦克风静音并还原前台窗口。
   */
  function exitTypingMode() {
    if (!lastTypingMode) {
      setCommandOpen(false);
      return;
    }
    lastTypingMode = false;
    setCommandOpen(false);
    commandInput.placeholder = DEFAULT_COMMAND_PLACEHOLDER;
    fireAction('typing:off');
  }

  /**
   * 草稿箱来源:命令框里正在打的字优先,没打字就取刚才的语音转写(只认用户正在听/刚落音的那句,
   * 不读 AI 回答字幕)。复用 desktop_hud_ask 既有窄桥,不新增 Tauri 命令。
   */
  function voiceDraftText(snap) {
    if (!snap) return '';
    var transcript = typeof snap.voiceTranscript === 'string' ? snap.voiceTranscript.trim() : '';
    if (transcript) return transcript;
    var voice = snap.voiceState || 'idle';
    var caption = typeof snap.caption === 'string' ? snap.caption.trim() : '';
    return voice === 'listening' || voice === 'connecting' ? caption : '';
  }

  function currentDraftSource() {
    var typed = (commandInput.value || '').trim();
    if (typed) return { text: typed, source: 'input' };
    var spoken = voiceDraftText(snapshot);
    if (spoken) return { text: spoken, source: 'voice' };
    return { text: '', source: '' };
  }

  function transferDraftToDialog() {
    if (commandBusy) return;
    var draft = currentDraftSource();
    if (!draft.text) {
      commandInput.placeholder = '先输入文字，或说一句再点转草稿';
      commandInput.focus();
      return;
    }
    var doneText = '已放进对话框草稿';
    if (previewMode) {
      commandInput.value = '';
      commandInput.placeholder = doneText;
      setCommandOpen(true);
      return;
    }
    commandBusy = true;
    bridgeInvoke('desktop_hud_ask', { text: draft.text }).then(
      function () {
        commandBusy = false;
        commandInput.value = '';
        commandInput.placeholder = doneText;
        setCommandOpen(false);
      },
      function (error) {
        commandBusy = false;
        commandInput.placeholder = '放进对话框失败，请再试一次';
        commandInput.focus();
        console.warn('[desktop-hud] draft transfer failed', error);
      }
    );
  }

  /**
   * 实时语音会话活跃时,把本地文字框里的话交给主窗口 VoiceStream 文字回合(与说话共用上下文)。
   * 复用既有 desktop_hud_action 窄桥的 voice-text: 前缀,不新增 Tauri 命令。
   */
  function sendVoiceText() {
    if (commandBusy) return;
    var text = (commandInput.value || '').trim();
    if (!text) {
      commandInput.placeholder = '先输入要对小方说的话';
      commandInput.focus();
      return;
    }
    if (previewMode) {
      commandInput.value = '';
      commandInput.placeholder = '已发给语音助手（预览）';
      setCommandOpen(true);
      return;
    }
    commandBusy = true;
    bridgeInvoke('desktop_hud_action', { action: 'voice-text:' + text }).then(
      function (snap) {
        commandBusy = false;
        if (snap) applySnapshot(snap);
        commandInput.value = '';
        if (lastTypingMode) {
          commandInput.placeholder = '已发给语音助手，可继续打字';
          setCommandOpen(true);
        } else {
          commandInput.placeholder = '已发给语音助手，等它回应';
          setCommandOpen(false);
        }
        refresh();
      },
      function (error) {
        commandBusy = false;
        commandInput.placeholder = '没发出去：先在语音会话里说一句或打字连接';
        commandInput.focus();
        console.warn('[desktop-hud] voice text failed', error);
      }
    );
  }

  /**
   * 待命打字开场:直接经既有 desktop_hud_ask 窄桥带 autoSend=true,
   * 主窗沿用既有 draftInput+draftAutoSend 通道直接发起任务,不新造发送协议。
   */
  function sendIdleTyping() {
    if (commandBusy) return;
    var text = (commandInput.value || '').trim();
    if (!text) {
      commandInput.placeholder = '先输入要对主助手说的话';
      commandInput.focus();
      return;
    }
    if (previewMode) {
      commandInput.value = '';
      commandInput.placeholder = '已发给主助手（预览）';
      setCommandOpen(true);
      return;
    }
    commandBusy = true;
    bridgeInvoke('desktop_hud_ask', { text: text, autoSend: true }).then(
      function () {
        commandBusy = false;
        commandInput.value = '';
        commandInput.placeholder = '已发给主助手';
        lastTypingMode = false;
        setCommandOpen(false);
        refresh();
      },
      function (error) {
        commandBusy = false;
        commandInput.placeholder = '没发出去，请再试一次';
        commandInput.focus();
        console.warn('[desktop-hud] idle typing send failed', error);
      }
    );
  }

  function submitCommand() {
    var text = (commandInput.value || '').trim();
    if (!text || commandBusy) return;
    if (previewMode) {
      commandInput.value = '';
      setCommandOpen(false);
      return;
    }
    commandBusy = true;
    bridgeInvoke('desktop_quick_command_execute', { text: text }).then(
      function (result) {
        commandBusy = false;
        if (!result || !result.matched) {
          commandBusy = true;
          bridgeInvoke('desktop_hud_ask', { text: text }).then(
            function () {
              commandBusy = false;
              commandInput.value = '';
              commandInput.placeholder = '没听懂，已放进对话框';
              setCommandOpen(false);
            },
            function () {
              commandBusy = false;
              commandInput.value = '';
              commandInput.placeholder = '没听懂，试试“打开记事本”“切到窗口 记事本”或“向下滚动 3 格”';
              commandInput.focus();
            }
          );
          return;
        }
        commandInput.value = '';
        commandInput.placeholder = '打开记事本，然后输入 你好';
        setCommandOpen(false);
        refresh();
      },
      function (error) {
        commandBusy = false;
        commandInput.placeholder = '这条口令没送出去，请再试一次';
        commandInput.focus();
        console.warn('[desktop-hud] command failed', error);
      }
    );
  }

  btnStop.addEventListener('click', function () { fireAction('stop'); });
  btnWake.addEventListener('click', function () {
    if (btnWake.disabled) return;
    btnWake.disabled = true;
    fireAction('wake');
    window.setTimeout(function () { btnWake.disabled = false; }, 1200);
  });
  btnResume.addEventListener('click', function () { fireAction('resume'); });
  // 悬停预览一旦被点中,立即晋升为正常协作条:之后不再因鼠标离开而自动收起。
  document.addEventListener('pointerdown', function () {
    if (previewMode) return;
    bridgeInvoke('desktop_hud_action', { action: 'peek-hold' }).catch(function () {});
  }, true);
  // 外部对标产品 支持暂停后按回车恢复;HUD 聚焦且不在输入框/命令栏时,回车直接复用 resume 动作。
  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Enter' || event.defaultPrevented || event.isComposing || event.repeat) return;
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (currentPhase !== 'stopped' && currentPhase !== 'takeover') return;
    if (hud.dataset.command === 'open' || lastTypingMode) return;
    var target = event.target;
    var tag = target && target.tagName ? String(target.tagName).toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A') return;
    if (target && target.isContentEditable) return;
    event.preventDefault();
    fireAction('resume');
  });
  btnClose.addEventListener('click', function () { fireAction('hide'); });
  btnTimeline.addEventListener('click', function () { fireAction('timeline'); });
  btnStats.addEventListener('click', function () { fireAction('stats'); });
  btnSettings.addEventListener('click', function () { fireAction('settings'); });
  modeChip.addEventListener('click', function () {
    if (previewMode) return;
    var current = modeChip.dataset.mode || 'standard';
    var index = MODE_ORDER.indexOf(current);
    var next = MODE_ORDER[(index + 1) % MODE_ORDER.length];
    fireAction('mode:' + next);
  });
  speedChip.addEventListener('click', function () {
    if (previewMode) return;
    var current = snapshot && snapshot.actionSpeed ? snapshot.actionSpeed : 'balanced';
    var index = SPEED_ORDER.indexOf(current);
    var next = SPEED_ORDER[(index + 1) % SPEED_ORDER.length];
    fireAction('speed:' + next);
  });
  btnMute.addEventListener('click', function () { fireAction('mute'); });
  btnCommand.addEventListener('click', function () {
    var open = hud.dataset.command !== 'open';
    if (!open && lastTypingMode) {
      exitTypingMode();
      return;
    }
    setCommandOpen(open);
    if (open && previewCommand) commandInput.value = '打开记事本，然后输入 你好';
    if (open && previewDraft) commandInput.placeholder = '也可以直接输入文字再点转草稿';
  });
  btnCommandDraft.addEventListener('click', transferDraftToDialog);
  btnCommandVoice.addEventListener('click', sendVoiceText);
  commandInput.addEventListener('keydown', function (event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (lastTypingMode) {
        if (!btnCommandVoice.hidden && !btnCommandVoice.disabled) sendVoiceText();
        else sendIdleTyping();
      } else if (event.shiftKey && !btnCommandVoice.hidden && !btnCommandVoice.disabled) sendVoiceText();
      else if (event.ctrlKey || event.metaKey) transferDraftToDialog();
      else submitCommand();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      if (lastTypingMode) {
        exitTypingMode();
      } else {
        setCommandOpen(false);
        if (previewCommand) commandInput.value = '打开记事本，然后输入 你好';
      }
    }
  });

  if (previewMode) {
    if (previewBackgroundWatch) {
      applySnapshot({
        voiceState: 'idle',
        volume: 0,
        caption: '',
        backgroundWatching: true,
        computer: {
          enabled: true,
          mode: 'standard',
          active: false,
          watching: true,
          stopped: false,
          userTaken: false,
          focusWindow: '记事本'
        }
      });
      return;
    }
    if (previewWatch) {
      applySnapshot({
        voiceState: 'listening',
        volume: 0.12,
        caption: '看着屏幕',
        computer: {
          enabled: true,
          mode: 'standard',
          active: false,
          watching: true,
          stopped: false,
          userTaken: false,
          focusWindow: '记事本'
        }
      });
      return;
    }
    if (previewVoiceFollowup) {
      applySnapshot({
        voiceState: 'thinking',
        volume: 0.18,
        caption: '再点一下确定',
        computer: {
          enabled: true,
          mode: 'standard',
          active: true,
          stopped: false,
          userTaken: false,
          lastAction: '点击控件 确定',
          lastOutcome: '',
          inFlight: true,
          focusWindow: '记事本'
        }
      });
      return;
    }
    if (previewVoiceAction) {
      applySnapshot({
        voiceState: 'thinking',
        volume: 0.2,
        caption: '帮我打开记事本，然后输入你好',
        computer: {
          enabled: true,
          mode: 'standard',
          active: true,
          stopped: false,
          userTaken: false,
          lastAction: '打开应用 记事本',
          lastOutcome: '',
          inFlight: true,
          focusWindow: '记事本'
        }
      });
      return;
    }
    if (previewPaused) {
      applySnapshot({
        voiceState: 'listening',
        volume: 0.12,
        caption: '停',
        computer: {
          enabled: true,
          mode: 'standard',
          active: false,
          stopped: true,
          userTaken: false
        }
      });
      return;
    }
    if (previewPrivacyAction) {
      applySnapshot({
        voiceState: 'idle',
        volume: 0,
        computer: {
          enabled: true,
          mode: 'standard',
          active: true,
          stopped: false,
          userTaken: false,
          lastAction: '输入文字',
          lastOutcome: 'blocked',
          lastReason: '隐私应用已拦截操作',
          inFlight: false,
          focusWindow: '1Password'
        }
      });
      return;
    }
    if (previewModeChip) {
      applySnapshot({
        voiceState: 'idle',
        volume: 0,
        computer: {
          enabled: true,
          mode: 'step_confirm',
          active: false,
          stopped: false,
          userTaken: false,
          lastAction: '',
          lastOutcome: '',
          lastReason: '',
          inFlight: false,
          focusWindow: ''
        }
      });
      return;
    }
    if (previewLaunch) {
      applySnapshot({
        voiceState: 'idle',
        volume: 0,
        computer: {
          enabled: true,
          mode: 'standard',
          active: true,
          stopped: false,
          userTaken: false,
          lastAction: '等“记事本”窗口打开',
          lastOutcome: '',
          lastReason: '',
          inFlight: true,
          focusWindow: ''
        }
      });
      return;
    }
    if (previewWait) {
      applySnapshot({
        voiceState: 'idle',
        volume: 0,
        computer: {
          enabled: true,
          mode: 'standard',
          active: true,
          stopped: false,
          userTaken: false,
          lastAction: '等“记事本”窗口出现',
          lastOutcome: '',
          lastReason: '',
          inFlight: true,
          focusWindow: ''
        }
      });
      return;
    }
    if (previewWaitControl) {
      applySnapshot({
        voiceState: 'idle',
        volume: 0,
        computer: {
          enabled: true,
          mode: 'standard',
          active: true,
          stopped: false,
          userTaken: false,
          lastAction: '等“确定”控件出现',
          lastOutcome: '',
          lastReason: '',
          inFlight: true,
          focusWindow: '记事本'
        }
      });
      return;
    }
    if (previewActivate) {
      applySnapshot({
        voiceState: 'idle',
        volume: 0,
        computer: {
          enabled: true,
          mode: 'standard',
          active: true,
          stopped: false,
          userTaken: false,
          lastAction: '切到窗口“记事本”',
          lastOutcome: '',
          lastReason: '',
          inFlight: true,
          focusWindow: ''
        }
      });
      return;
    }
    if (previewMismatch) {
      applySnapshot({
        voiceState: 'idle',
        volume: 0,
        computer: {
          enabled: true,
          mode: 'standard',
          active: true,
          stopped: false,
          userTaken: false,
          lastAction: '输入文字',
          lastOutcome: 'blocked',
          lastReason: '窗口跟预期不一致，已停手',
          inFlight: false,
          focusWindow: '记事本'
        }
      });
      return;
    }
    if (previewLoop) {
      applySnapshot({
        voiceState: 'idle',
        volume: 0,
        computer: {
          enabled: true,
          mode: 'standard',
          active: true,
          stopped: false,
          userTaken: false,
          lastAction: '点击鼠标',
          lastOutcome: 'blocked',
          lastReason: '动作重复太多次，已拦下',
          inFlight: false,
          focusWindow: '记事本'
        }
      });
      return;
    }
    if (previewRollback) {
      applySnapshot({
        voiceState: 'idle',
        volume: 0,
        computer: {
          enabled: true,
          mode: 'standard',
          active: true,
          stopped: false,
          userTaken: false,
          lastAction: '点击鼠标',
          lastOutcome: 'failed',
          lastReason: '操作没成功，已松开鼠标',
          inFlight: false,
          focusWindow: '记事本'
        }
      });
      return;
    }
    if (previewPrivacy) {
      applySnapshot({
        voiceState: 'idle',
        volume: 0,
        computer: {
          enabled: true,
          mode: 'standard',
          active: true,
          stopped: false,
          userTaken: false,
          lastAction: '截取屏幕',
          lastOutcome: 'blocked',
          lastReason: '隐私应用已拦截截屏',
          inFlight: false,
          focusWindow: '1Password'
        }
      });
      return;
    }
    if (previewTypingIdle) {
      applySnapshot({
        voiceState: 'idle',
        volume: 0,
        typingMode: true,
        hudModeShortcut: 'Ctrl+Alt+D',
        computer: {
          enabled: true,
          mode: 'standard',
          active: false,
          stopped: false,
          userTaken: false
        }
      });
      commandInput.value = '帮我整理桌面上的文件';
      commandInput.placeholder = '打字说一句，回车发给主助手';
      return;
    }
    if (previewTyping) {
      applySnapshot({
        voiceState: 'listening',
        volume: 0.36,
        caption: '正在听你说',
        muted: true,
        typingMode: true,
        hudModeShortcut: 'Ctrl+Alt+D',
        computer: {
          enabled: true,
          mode: 'standard',
          active: false,
          stopped: false,
          userTaken: false
        }
      });
      return;
    }
    if (previewVoiceText) {
      applySnapshot({
        voiceState: 'listening',
        volume: 0.36,
        caption: '正在听你说',
        computer: {
          enabled: true,
          mode: 'standard',
          active: false,
          stopped: false,
          userTaken: false
        }
      });
      setCommandOpen(true);
      commandInput.value = '把三条要点整理成待办';
      commandInput.placeholder = '直接打字，点「发给语音」说给助手听';
      return;
    }
    if (previewBargeIn) {
      applySnapshot({
        voiceState: 'thinking',
        volume: 0,
        caption: '等等，先别发，改成只整理三行',
        voiceTranscript: '等等，先别发，改成只整理三行',
        computer: {
          enabled: true,
          mode: 'standard',
          active: false,
          stopped: false,
          userTaken: false
        }
      });
      return;
    }
    if (previewDraft) {
      applySnapshot({
        voiceState: 'thinking',
        volume: 0,
        caption: '把刚才讨论的三条要点整理成待办清单',
        voiceTranscript: '把刚才讨论的三条要点整理成待办清单',
        computer: {
          enabled: true,
          mode: 'standard',
          active: false,
          stopped: false,
          userTaken: false
        }
      });
      setCommandOpen(true);
      commandInput.value = '';
      commandInput.placeholder = '也可以直接输入文字再点转草稿';
      return;
    }
    if (previewAsk) {
      applySnapshot({
        voiceState: 'idle',
        volume: 0,
        computer: {
          enabled: true,
          mode: 'standard',
          active: false,
          stopped: false,
          userTaken: false
        }
      });
      setCommandOpen(true);
      commandInput.value = '';
      commandInput.placeholder = '没听懂，已放进对话框';
      return;
    }
    if (previewCommand) {
      applySnapshot({
        voiceState: 'idle',
        volume: 0,
        computer: {
          enabled: true,
          mode: 'standard',
          active: true,
          stopped: false,
          userTaken: false,
          lastAction: '打开应用 记事本',
          lastOutcome: 'ok',
          inFlight: false,
          focusWindow: '记事本'
        }
      });
      setCommandOpen(true);
      commandInput.value = '打开记事本，然后输入 你好';
      return;
    }
    // 仅浏览器外观调试用;真实桌面窗口走 Tauri IPC,不读这段。
    var demoPhases = [
      { voiceState: 'listening', volume: 0.52, caption: '帮我把这个页面的摘要整理一下', computer: { enabled: true, mode: 'standard', active: false, stopped: false, userTaken: false } },
      { voiceState: 'speaking', volume: 0.78, caption: '好的，我先看页面正文，再给你三条要点', computer: { enabled: true, mode: 'standard', active: false, stopped: false, userTaken: false } },
      { voiceState: 'listening', volume: 0.2, caption: '向下滚动三行', computer: { enabled: true, mode: 'standard', active: true, stopped: false, userTaken: false, lastAction: '滚动鼠标 竖向 -3 格', lastOutcome: 'ok', inFlight: true, focusWindow: '记事本' } },
      { voiceState: 'listening', volume: 0.2, caption: '向下滚动三行', computer: { enabled: true, mode: 'standard', active: true, stopped: false, userTaken: false, lastAction: '滚动鼠标 竖向 -3 格', lastOutcome: 'ok', inFlight: false, focusWindow: '记事本' } },
      { voiceState: 'listening', volume: 0.1, caption: '在输入框里说已确认发送', computer: { enabled: true, mode: 'standard', active: true, stopped: false, userTaken: false, awaiting: true, pendingAction: '输入文本“已确认发送”', pendingSecondsLeft: 18, focusWindow: '记事本' } },
      { voiceState: 'listening', volume: 0.1, caption: '算了，不要发送', computer: { enabled: true, mode: 'standard', active: true, stopped: false, userTaken: false, lastAction: '输入文本“已确认发送”', lastOutcome: 'declined', lastReason: '你在本机确认框点了“否”', focusWindow: '记事本' } },
      { voiceState: 'listening', volume: 0.1, caption: '再试一次', computer: { enabled: true, mode: 'standard', active: true, stopped: false, userTaken: false, lastAction: '点击 (935, 479)', lastOutcome: 'failed', lastReason: '系统没执行成功，可以让我再试一次', focusWindow: '记事本' } },
      { voiceState: 'listening', volume: 0.1, caption: '停', computer: { enabled: true, mode: 'standard', active: false, stopped: true, userTaken: false } }
    ];
    var demoIndex = 0;
    applySnapshot(demoPhases[0]);
    window.setInterval(function () {
      demoIndex = (demoIndex + 1) % demoPhases.length;
      applySnapshot(demoPhases[demoIndex]);
    }, 2600);
  } else {
    applySnapshot({ voiceState: 'idle', volume: 0, computer: {} });
    refresh();
    window.setInterval(refresh, 100);
  }

  function loop() {
    renderWave();
    window.requestAnimationFrame(loop);
  }
  window.requestAnimationFrame(loop);
})();
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
