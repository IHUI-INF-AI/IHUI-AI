// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]

//! IHUI AI 桌面端稳定启动器。
//!
//! 职责只有一个：让磁盘上永远有一个确定能启动的版本。
//! - 单版本铁律：稳定态 `versions/` 只留 `state.current` 一个目录；
//!   更新载荷先暂存 `updates/staged/<ver>`，交接前才搬入 `versions/<ver>`。
//! - 正常启动：读 state.json → 有 pending 就先把暂存载荷搬入 versions → 切指针 → 起 `versions/<current>/ihui-app.exe`
//! - 健康窗口：子进程活过 10s 记为健康、清空 previous 并删除旧版本；启动即崩连续两次 → 自动切回 previous
//! - 不碰运行中的文件：更新载荷先暂存在 `updates/staged/<ver>`，交接时才搬入版本目录并切指针
//! - 第二个快捷方式：只拉起 current 让壳的单实例插件聚焦，绝不切 pending
//!
//! 隐藏调试入口（只给本地验收脚本用，不暴露给壳）：
//!   --root <dir>          指定安装根（默认 = 本 exe 所在目录）
//!   --print-state         打印 state.json
//!   --switch-pending      只执行一次 pending 切换并落盘
//!   --set-pending <ver>   写 pending（不校验目录；验收脚本自己造）
//!   --mark-healthy        仅用于验收：写 last_good_at 并清 fail_count

mod log;
mod platform;

use ihui_launcher::state;
use serde_json::json;
use std::env;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, ExitStatus};
use std::thread;
use std::time::{Duration, Instant};

use state::{app_exe, list_payload_versions, now_secs, version_dir, Rollback, State, Switch};

const BOOT_GRACE: Duration = Duration::from_secs(10);
const POLL: Duration = Duration::from_millis(100);
/// 壳收到“立即重启”后必须用这个退出码退出；Launcher 看到它才原地切 pending 并重启。
/// 普通关窗是 0，普通崩溃是其它非零码，绝不能把“关窗”误判成“重启”。
const RESTART_EXIT_CODE: i32 = 42;
const EXIT_MISSING: i32 = 2;
const EXIT_SPAWN: i32 = 3;
const EXIT_CRASH_NO_ROLLBACK: i32 = 4;

/// 启动失败时既写日志，也给 GUI 用户一个原生可见出口（Launcher 无控制台）。
fn fatal(root: &Path, message: &str, code: i32) -> i32 {
    let detail = format!(
        "{message}\n\n安装目录：{}\n日志：{}",
        root.display(),
        root.join("launcher.log").display()
    );
    log::line(root, &format!("fatal: {message}"));
    platform::fatal(&detail);
    code
}

fn main() {
    std::process::exit(run());
}

fn run() -> i32 {
    // 一次收集完整 argv（含 argv0）：外链快速交接载荷与参数解析共用，避免热路径重复
    // 调 env::args() 再建一遍字符串表。
    let all_args: Vec<String> = env::args().collect();
    let raw: &[String] = if all_args.len() > 1 { &all_args[1..] } else { &[] };
    let root = match parse_root(raw) {
        Some(path) => path,
        None => match env::current_exe()
            .ok()
            .and_then(|p| p.parent().map(Path::to_path_buf))
        {
            Some(path) => path,
            None => return EXIT_MISSING,
        },
    };
    if root.as_os_str().is_empty() {
        return EXIT_MISSING;
    }

    // 2026-12-29(外链秒开二十七压): 带 URL 的唤起在碰互斥锁/调试参数扫描之前，
    // 直接把参数投给已在运行的壳并退出。热链实测省掉 CreateMutexW 等内核对象与若干次
    // 参数遍历；壳没在运行时这次失败会立即落回既有启动/重试流程，行为不变。
    let external_url_arg = raw.iter().any(|arg| {
        arg == "--ihui-url"
            || arg.starts_with("http://")
            || arg.starts_with("https://")
            || arg.starts_with("ihui://")
    });
    if external_url_arg {
        log::trace_mark(&root, "url-handoff:begin");
        platform::allow_foreground_handoff();
        if platform::fast_handoff_running(&root, &all_args) {
            log::trace_line(&root, "external-url: fast-handoff via WM_COPYDATA");
            // 三十三压：移交成功即一步 ExitProcess，省掉 Rust main 返回后的标准库/CRT
            // 收尾清理(实测外链进程从投递成功到退出仍占 1~2ms，点击热链上没有需要保留的清理)。
            platform::exit_immediately(0);
        }
    }

    if raw.iter().any(|arg| arg == "--print-state") {
        return match State::load(&root) {
            Ok(state) => {
                println!(
                    "{}",
                    serde_json::to_string_pretty(&state).unwrap_or_default()
                );
                0
            }
            Err(err) => {
                eprintln!("state unreadable: {err}");
                EXIT_MISSING
            }
        };
    }

    if let Some(value) = flag_value(raw, "--set-pending") {
        let mut state = match State::load(&root) {
            Ok(state) => state,
            Err(err) => {
                eprintln!("state unreadable: {err}");
                return EXIT_MISSING;
            }
        };
        state.pending = Some(value.to_string());
        if let Err(err) = state.save(&root) {
            eprintln!("state save failed: {err}");
            return EXIT_MISSING;
        }
        log::line(&root, &format!("debug: set pending={value}"));
        println!(
            "{}",
            serde_json::to_string_pretty(&state).unwrap_or_default()
        );
        return 0;
    }

    if raw.iter().any(|arg| arg == "--switch-pending") {
        let mut state = match State::load(&root) {
            Ok(state) => state,
            Err(err) => {
                eprintln!("state unreadable: {err}");
                return EXIT_MISSING;
            }
        };
        let switched = state.begin_launch();
        if let Err(err) = state.save(&root) {
            eprintln!("state save failed: {err}");
            return EXIT_MISSING;
        }
        if let Some(switch) = switched {
            log::line(
                &root,
                &format!("debug: switched {} -> {}", switch.from, switch.to),
            );
        }
        println!(
            "{}",
            serde_json::to_string_pretty(&state).unwrap_or_default()
        );
        return 0;
    }

    if raw.iter().any(|arg| arg == "--mark-healthy") {
        let mut state = match State::load(&root) {
            Ok(state) => state,
            Err(err) => {
                eprintln!("state unreadable: {err}");
                return EXIT_MISSING;
            }
        };
        state.mark_healthy();
        if let Err(err) = state.save(&root) {
            eprintln!("state save failed: {err}");
            return EXIT_MISSING;
        }
        println!(
            "{}",
            serde_json::to_string_pretty(&state).unwrap_or_default()
        );
        return 0;
    }

    let passthrough = passthrough_args(raw);
    let guard = platform::primary_guard(&root);

    if !guard.is_primary() {
        // 已有 Launcher 在跑：说明应用实例也在运行。先用轻量 Launcher 直接把本次
        // argv 投给壳的单实例隐藏窗并立即退出（2026-12-27：实测 518KB Launcher 比
        // 重新加载 43MB ihui-app.exe 快一个数量级，点链接/授权回跳不再等 1s+）。
        // 投递失败（壳还在启动相位/隐藏窗暂未出现/不应答）才落回原「起壳」路径。
        platform::allow_foreground_handoff();
        // 2026-12-28(外链秒开):壳可能刚被看门狗以 --minimized 拉起，single-instance
        // 隐藏窗还没出现。旧实现只投一次失败就再 spawn 一个 43MB 壳，既慢又和启动相位打架。
        // 这里在短窗口内重试，等隐藏消息窗就绪后立刻投递并退出。
        let handoff_started = Instant::now();
        loop {
            if platform::fast_handoff_running(&root, &all_args) {
                log::trace_line(&root, "secondary: fast-handoff via WM_COPYDATA");
                return 0;
            }
            if handoff_started.elapsed() >= Duration::from_millis(1800) {
                break;
            }
            thread::sleep(Duration::from_millis(30));
        }
        // 已有 Launcher 在跑：只起 current 让壳的单实例插件把窗口拉到前台，绝不切 pending。
        let state = match State::load(&root) {
            Ok(state) => state,
            Err(err) => {
                eprintln!("state unreadable: {err}");
                return EXIT_MISSING;
            }
        };
        return match spawn_app(&root, &state.current, &passthrough, true) {
            Ok(mut child) => {
                log::line(
                    &root,
                    &format!(
                        "secondary: spawn current={} pid={}",
                        state.current,
                        child.id()
                    ),
                );
                // 壳的单实例插件会很快把第二个进程退掉；最多等 3s 防止僵尸。
                let started = Instant::now();
                while started.elapsed() < Duration::from_secs(3) {
                    match child.try_wait() {
                        Ok(Some(status)) => return status.code().unwrap_or(0),
                        Ok(None) => thread::sleep(POLL),
                        Err(_) => return 0,
                    }
                }
                0
            }
            Err(err) => {
                eprintln!("spawn current failed: {err}");
                EXIT_SPAWN
            }
        };
    }

    // 2026-12-28: 即使 Launcher 自己不是常驻（被测试/其他入口直接拉起过壳、或
    // Launcher 上次退出），只要当前安装目录的壳还在运行，也先走 WM_COPYDATA 快投，
    // 不再为了转发一个 URL 重新拉起 43MB 壳等它初始化单实例插件（真机实测 2.3s）。
    platform::allow_foreground_handoff();
    if platform::fast_handoff_running(&root, &all_args) {
        log::trace_line(&root, "primary: existing shell fast-handoff via WM_COPYDATA");
        return 0;
    }

    let mut state = match State::load_or_bootstrap(&root) {
        Ok(state) => state,
        Err(err) => {
            return fatal(
                &root,
                &format!("没有可启动的版本，安装可能不完整：{err}"),
                EXIT_MISSING,
            );
        }
    };

    // pending 载荷可能在 updates/staged/<ver>（新版本下载暂存区）或已在 versions/<ver>
    // （旧版更新器/安装器留下）。先尝试把暂存载荷搬进 versions；两者都没有才丢弃
    // pending，绝不让用户切到空指针。
    let mut state_dirty = false;
    if let Some(pending) = state.pending.clone() {
        if !promote_pending_from_staging(&root, &pending) {
            log::line(&root, &format!("pending {pending} has no payload; dropped"));
            state.pending = None;
            state_dirty = true;
        }
    }

    // current 目录被误删/被杀软隔离/半截安装：不能直接报 EXIT_SPAWN 等下一次，
    // 自动从 versions/ 里挑一个真有 ihui-app.exe 的最高版本顶上（排除已知 bad）。
    if state.pending.is_none()
        && !app_exe(&root, &state.current)
            .map(|p| p.is_file())
            .unwrap_or(false)
    {
        let candidates: Vec<String> = list_payload_versions(&root)
            .unwrap_or_default()
            .into_iter()
            .filter(|v| state.bad.as_deref() != Some(v.as_str()))
            .collect();
        if let Some(fallback) = candidates
            .into_iter()
            .max_by(|a, b| ihui_launcher::state::compare_versions(a, b))
        {
            log::line(
                &root,
                &format!(
                    "heal: current={} missing; fallback={fallback}",
                    state.current
                ),
            );
            state.current = fallback;
            state.fail_count = 0;
            if state
                .previous
                .as_deref()
                .map(|v| app_exe(&root, v).map(|p| p.is_file()).unwrap_or(false))
                .unwrap_or(false)
                == false
            {
                state.previous = None;
            }
            let _ = state.save(&root);
            state_dirty = false;
        }
    }

    // 2026-12-28 冷启动提速：普通启动（无 pending / 无需修复）时 state.json 内容一个字节
    // 都没变，不再每次都原子写盘 + fsync（机械盘上实测白等 ~1s）。只有真的切换/修复/丢弃
    // pending 才落盘；健康窗口与失败记账仍按原路径保存。
    let had_pending = state.pending.is_some();
    let switched = state.begin_launch();
    state_dirty |= had_pending;
    if state_dirty {
        if let Err(err) = state.save(&root) {
            log::line(&root, &format!("state save before launch failed: {err}"));
        }
    }
    if let Some(Switch { from, to }) = switched {
        log::line(&root, &format!("switch: {from} -> {to}"));
    }

    log::line(
        &root,
        &format!(
            "launch: current={} previous={} pending={} fail_count={}",
            state.current,
            state.previous.as_deref().unwrap_or("-"),
            state.pending.as_deref().unwrap_or("-"),
            state.fail_count
        ),
    );

    watch(&root, state, &passthrough)
}

/// 起子进程 → 健康窗口 → 崩溃两次回滚。返回 Launcher 最终退出码。
fn watch(root: &Path, mut state: State, passthrough: &[String]) -> i32 {
    loop {
        let mut child = match spawn_app(root, &state.current, passthrough, false) {
            Ok(child) => child,
            Err(err) => {
                log::line(
                    root,
                    &format!("spawn failed: current={} err={err}", state.current),
                );
                // 起不来等价于启动失败；连续两次后回滚。
                if let Some(rollback) = force_spawn_failure(&mut state) {
                    if let Err(code) = persist_or_fatal(root, &state, "回滚状态写入失败") {
                        return code;
                    }
                    write_rollback_notice(root, &rollback);
                    continue;
                }
                if let Err(err) = state.save(root) {
                    log::line(
                        root,
                        &format!("state save after spawn failure failed: {err}"),
                    );
                }
                return fatal(
                    root,
                    "应用启动失败（进程无法拉起）。请重装或查看日志。",
                    EXIT_SPAWN,
                );
            }
        };

        log::line(
            root,
            &format!("child: version={} pid={}", state.current, child.id()),
        );
        // 旧版本目录清理是后台维护，不挡首屏：等壳进程已拉起后再在后台线程做，
        // 机械盘上扫描/删除旧版本目录的耗时不再算进点击到启动的延迟。
        let cleanup_root = root.to_path_buf();
        let cleanup_state = state.clone();
        std::thread::spawn(move || {
            match state::cleanup_versions(&cleanup_root, &cleanup_state) {
                Ok(removed) if !removed.is_empty() => {
                    log::line(&cleanup_root, &format!("cleanup: {}", removed.join(",")));
                }
                Ok(_) => {}
                Err(err) => log::line(&cleanup_root, &format!("cleanup failed: {err}")),
            }
        });

        let started = Instant::now();
        let mut healthy = false;
        let status = loop {
            match child.try_wait() {
                Ok(Some(status)) => break Some(status),
                Ok(None) => {}
                Err(err) => {
                    log::line(root, &format!("wait failed: {err}"));
                    break None;
                }
            }
            if !healthy && started.elapsed() >= BOOT_GRACE {
                state.mark_healthy();
                if let Err(err) = state.save(root) {
                    log::line(root, &format!("state save after healthy failed: {err}"));
                }
                healthy = true;
                log::line(root, &format!("healthy: version={}", state.current));
                match state::cleanup_versions(root, &state) {
                    Ok(removed) if !removed.is_empty() => {
                        log::line(root, &format!("cleanup: {}", removed.join(",")));
                    }
                    _ => {}
                }
            }
            thread::sleep(POLL);
        };

        let code = match status {
            Some(status) => exit_code(&status),
            None => -1,
        };
        // 旧版壳（≤1.34.0）在 Windows 调 Tauri app.exit(42) 时实际以 0 退出；它退出前
        // 刚写过 `[秒] restart: handoff exit=42`。识别这条新鲜日志，老版本点“立即重启”
        // 也能完成切换；普通关窗/托盘退出不会写这条日志，绝不会被误判成重启。
        let legacy_handoff = code == 0 && legacy_restart_handoff(root);

        if code == RESTART_EXIT_CODE || legacy_handoff {
            if legacy_handoff {
                log::line(root, "restart: legacy handoff (exit=0, recent update.log marker)");
            }
            // 壳已经把草稿/窗口状态 flush 完，用 42 交棒。重新读盘拿它写的 pending。
            let mut fresh = match State::load(root) {
                Ok(state) => state,
                Err(err) => {
                    log::line(
                        root,
                        &format!("restart: state reload failed: {err}; keep in-memory"),
                    );
                    state
                }
            };
            if let Some(pending) = fresh.pending.clone() {
                if !promote_pending_from_staging(root, &pending) {
                    log::line(
                        root,
                        &format!("restart: pending {pending} has no payload; dropped"),
                    );
                    fresh.pending = None;
                    let _ = fresh.save(root);
                }
            }
            let switched = fresh.begin_launch();
            if let Err(err) = fresh.save(root) {
                log::line(root, &format!("restart: state save failed: {err}"));
            }
            state = fresh;
            match switched {
                Some(Switch { from, to }) => {
                    log::line(root, &format!("restart-switch: {from} -> {to}"));
                }
                None => log::line(
                    root,
                    &format!("restart: no pending, relaunch {}", state.current),
                ),
            }
            continue;
        }

        if code == 0 {
            log::line(root, &format!("exit: version={} code=0", state.current));
            // 2026-12-31(外链常驻兜底):用户正常退出主程序(或隐藏 broker 被显式关闭)后,
            // 立刻补起一个隐藏 broker 待命。否则下一次点外链只能冷启整壳(实测 0.7~2s+);
            // 补起后下一次点击仍是已预暖的隐藏 broker 热路径。子进程独立于 Launcher 存活。
            let broker_args = ["--broker".to_string()];
            match spawn_app(root, &state.current, &broker_args, false) {
                Ok(child) => log::line(
                    root,
                    &format!("broker: respawn after clean exit pid={}", child.id()),
                ),
                Err(err) => log::line(root, &format!("broker: respawn failed: {err}")),
            }
            return 0;
        }

        if healthy {
            // 跑起来之后才崩：不自动回滚（可能是用户数据/环境问题），交给下次启动与遥测。
            if let Err(err) = state.save(root) {
                log::line(
                    root,
                    &format!("state save after healthy crash failed: {err}"),
                );
            }
            log::line(
                root,
                &format!("crash-after-healthy: version={} code={code}", state.current),
            );
            return code;
        }

        log::line(
            root,
            &format!(
                "crash-before-healthy: version={} code={code}",
                state.current
            ),
        );
        if let Some(rollback) = state.mark_failure() {
            if let Err(code) = persist_or_fatal(root, &state, "回滚状态写入失败") {
                return code;
            }
            write_rollback_notice(root, &rollback);
            log::line(
                root,
                &format!("rollback: {} -> {}", rollback.from, rollback.to),
            );
            continue;
        }
        if let Err(code) = persist_or_fatal(root, &state, "启动失败计数写入失败") {
            return code;
        }
        if state.fail_count == 1 {
            log::line(root, "retry: first crash, relaunch same version");
            continue;
        }
        return fatal(
            root,
            "新版本连续启动失败，且没有可回退的旧版本。请重新安装。",
            EXIT_CRASH_NO_ROLLBACK,
        );
    }
}

/// 起进程失败：有 previous 就立刻回滚，没有就返回 None。
fn force_spawn_failure(state: &mut State) -> Option<Rollback> {
    state.rollback_now()
}

/// 确保 pending 的载荷在 `versions/<ver>` 中就绪：优先把 `updates/staged/<ver>`
/// 搬进来（单版本铁律下暂存区不算安装版本），兼容已在 versions 里的旧载荷。
fn promote_pending_from_staging(root: &Path, version: &str) -> bool {
    if app_exe(root, version)
        .map(|p| p.is_file())
        .unwrap_or(false)
    {
        return true;
    }
    match state::promote_staged_payload(root, version) {
        Ok(true) => {
            log::line(root, &format!("promote: staged {version} -> versions/{version}"));
            true
        }
        Ok(false) => false,
        Err(err) => {
            log::line(root, &format!("promote: {version} failed: {err}"));
            false
        }
    }
}

fn spawn_app(root: &Path, version: &str, passthrough: &[String], focus: bool) -> io::Result<Child> {
    let exe = app_exe(root, version).ok_or_else(|| {
        io::Error::new(
            io::ErrorKind::InvalidInput,
            format!("illegal version: {version}"),
        )
    })?;
    if !exe.is_file() {
        return Err(io::Error::new(
            io::ErrorKind::NotFound,
            format!("payload missing: {}", exe.display()),
        ));
    }

    let mut command = Command::new(&exe);
    command.current_dir(root);
    command.env("IHUI_INSTALL_ROOT", root);
    command.env("IHUI_LAUNCHER_PID", std::process::id().to_string());
    if focus {
        command.env("IHUI_FOCUS_REQUEST", "1");
        platform::allow_foreground_handoff();
    }
    for arg in passthrough {
        command.arg(arg);
    }
    command.spawn()
}

fn exit_code(status: &ExitStatus) -> i32 {
    status.code().unwrap_or(-1)
}

/// 兼容旧版壳在 Windows 上 app.exit(42) 退成 0 的交棒：只在 update.log 最后一行
/// 恰好是 60 秒内的 `restart: handoff exit=42` 时判真。
fn legacy_restart_handoff(root: &Path) -> bool {
    let Ok(body) = fs::read_to_string(root.join("update.log")) else {
        return false;
    };
    let Some(last) = body.lines().rev().find(|line| !line.trim().is_empty()) else {
        return false;
    };
    let Some(rest) = last.strip_prefix('[') else {
        return false;
    };
    let Some((ts, msg)) = rest.split_once(']') else {
        return false;
    };
    let Ok(ts) = ts.trim().parse::<u64>() else {
        return false;
    };
    let now = now_secs();
    let fresh = ts <= now.saturating_add(5) && now.saturating_sub(ts) <= 60;
    fresh && msg.trim() == "restart: handoff exit=42"
}

/// 回滚/失败计数必须落盘：写不进去时不能只在内存里“回滚过”然后继续。
/// 装进只读目录时磁盘仍是坏版本指针，下次启动会再次掉进同一个坑。
fn persist_or_fatal(root: &Path, state: &State, context: &str) -> Result<(), i32> {
    if let Err(err) = state.save(root) {
        log::line(root, &format!("{context}: {err}"));
        return Err(fatal(
            root,
            &format!(
                "{context}。安装目录可能不可写，已停止以免反复启动坏版本。请重装修复权限或查看日志。"
            ),
            EXIT_CRASH_NO_ROLLBACK,
        ));
    }
    Ok(())
}

fn write_rollback_notice(root: &Path, rollback: &Rollback) {
    let notice = json!({
        "schema": 1,
        "from": rollback.from,
        "to": rollback.to,
        "at": now_secs(),
        "reason": "boot-failed",
    });
    let path = root.join("rollback-notice.json");
    let text = serde_json::to_vec_pretty(&notice).unwrap_or_default();
    if let Err(err) = fs::write(&path, text) {
        log::line(root, &format!("write rollback notice failed: {err}"));
    }
}

fn parse_root(args: &[String]) -> Option<PathBuf> {
    if let Some(value) = flag_value(args, "--root") {
        return Some(PathBuf::from(value));
    }
    args.iter().find_map(|arg| {
        arg.strip_prefix("--root=")
            .filter(|value| !value.is_empty())
            .map(PathBuf::from)
    })
}

fn flag_value<'a>(args: &'a [String], flag: &str) -> Option<&'a str> {
    let mut iter = args.iter();
    while let Some(arg) = iter.next() {
        if arg == flag {
            return iter.next().map(String::as_str);
        }
        if let Some(value) = arg.strip_prefix(&format!("{flag}=")) {
            return Some(value);
        }
    }
    None
}

fn passthrough_args(args: &[String]) -> Vec<String> {
    let mut out = Vec::new();
    let mut index = 0;
    while index < args.len() {
        let arg = &args[index];
        if arg == "--root" {
            index += 2;
            continue;
        }
        if arg == "--set-pending" {
            index += 2;
            continue;
        }
        if arg == "--print-state"
            || arg == "--switch-pending"
            || arg == "--mark-healthy"
            || arg.starts_with("--root=")
            || arg.starts_with("--set-pending=")
        {
            index += 1;
            continue;
        }
        out.push(arg.clone());
        index += 1;
    }
    out
}

/// 供验收脚本复用：确保 versions/<ver> 存在（不创建 state）。
#[allow(dead_code)]
fn ensure_version_dir(root: &Path, version: &str) -> io::Result<PathBuf> {
    let dir = version_dir(root, version)
        .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidInput, "illegal version"))?;
    fs::create_dir_all(&dir)?;
    Ok(dir)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
