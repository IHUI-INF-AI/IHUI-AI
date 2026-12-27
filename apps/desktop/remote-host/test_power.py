# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
"""[IHUI-AI-PROVENANCE]
远程电源被控端模块单测（RP-61/62/63）：全部走模拟/假执行器，不触发任何真实电源动作。
运行：python -m unittest apps/desktop/remote-host/test_power.py -v
"""
from __future__ import annotations

import json
import sys
import threading
import time
import unittest
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import power  # noqa: E402


ALL_ACTIONS_CAPS = {"actions": ["lock", "sleep", "shutdown", "reboot"]}


class FakeExecutor:
    def __init__(self, result=(True, "", "")):
        self.result = result
        self.calls: list[str] = []
        self.aborted = 0
        self.started = threading.Event()
        self.release = threading.Event()
        self.release.set()
        self.blocking = False

    def execute(self, action: str):
        self.calls.append(action)
        self.started.set()
        if self.blocking:
            self.release.wait(0.5)
        return self.result

    def abort_system_shutdown(self):
        self.aborted += 1
        return True, ""


class Collector:
    def __init__(self, wait_for: str | None = None):
        self.events: list[dict] = []
        self._lock = threading.Lock()
        self._event = threading.Event()
        self.wait_for = wait_for

    def emit(self, payload: dict) -> None:
        with self._lock:
            self.events.append(payload)
            if self.wait_for and payload.get("status") == self.wait_for:
                self._event.set()

    def wait(self, timeout: float = 3.0) -> bool:
        return self._event.wait(timeout)

    def kinds(self) -> list[str]:
        with self._lock:
            return [str(e.get("type")) + ":" + str(e.get("status") or "") for e in self.events]

    def find(self, **conditions):
        with self._lock:
            return [e for e in self.events if all(e.get(k) == v for k, v in conditions.items())]


def make_cmd(request_id: str, action: str, delay: int = 0, intent: str = "intent-abc", expires_delta_ms: int = 30_000) -> dict:
    return {
        "type": "power_cmd",
        "version": 1,
        "requestId": request_id,
        "action": action,
        "delaySec": delay,
        "intentToken": intent,
        "issuedAt": int(time.time() * 1000),
        "expiresAt": int(time.time() * 1000) + expires_delta_ms,
    }


class ResolveAndCapsTests(unittest.TestCase):
    def test_resolve_power_mode_default_off_and_legacy_override(self):
        self.assertEqual(power.resolve_power_mode({}), "off")
        self.assertEqual(power.resolve_power_mode({"IHUI_REMOTE_POWER_MODE": "simulate"}), "simulate")
        self.assertEqual(power.resolve_power_mode({"IHUI_REMOTE_POWER_MODE": "LIVE"}), "live")
        self.assertEqual(power.resolve_power_mode({"IHUI_REMOTE_POWER_MODE": "bogus"}), "off")
        self.assertEqual(
            power.resolve_power_mode({"IHUI_REMOTE_POWER_MODE": "live", "IHUI_REMOTE_NO_POWER": "1"}),
            "off",
        )

    def test_build_host_caps_off_hides_power_and_wol(self):
        net = power.NetworkInfo(adapter="Ethernet", mac="AA:BB:CC:DD:EE:FF", ipv4="192.168.1.5", broadcast="192.168.1.255", lan_id="x" * 32)
        sysinfo = power.SystemPowerInfo(sleep_available=True, hibernation_enabled=True, session_state="logged_in")
        caps = power.build_host_caps("off", net, sysinfo, now_ms=123)
        self.assertEqual(caps["powerMode"], "off")
        self.assertEqual(caps["actions"], [])
        self.assertFalse(caps["cancellable"])
        self.assertFalse(caps["wol"]["supported"])
        self.assertIsNone(caps["wol"]["broadcast"])
        self.assertIsNone(caps["wol"]["lanId"])
        self.assertFalse(caps["wol"]["relayEligible"])
        self.assertEqual(caps["probedAt"], 123)

    def test_build_host_caps_actions_and_hibernation(self):
        net = power.NetworkInfo(adapter="Ethernet", mac="AA:BB:CC:DD:EE:FF", ipv4="192.168.1.5", broadcast="192.168.1.255", lan_id="x" * 32)
        sysinfo = power.SystemPowerInfo(sleep_available=True, hibernation_enabled=False, session_state="locked")
        with mock.patch.object(power.sys, "platform", "win32"):
            caps = power.build_host_caps("simulate", net, sysinfo, now_ms=1)
        self.assertEqual(caps["actions"], ["lock", "sleep", "shutdown", "reboot"])
        self.assertNotIn("hibernate", caps["actions"])
        self.assertTrue(caps["wol"]["supported"])
        self.assertTrue(caps["wol"]["relayEligible"])
        self.assertEqual(caps["wol"]["mac"], "AA:BB:CC:DD:EE:FF")
        self.assertEqual(caps["wol"]["lanId"], "x" * 32)
        self.assertEqual(caps["sessionState"], "locked")
        sysinfo2 = power.SystemPowerInfo(sleep_available=True, hibernation_enabled=True, session_state="logged_in")
        with mock.patch.object(power.sys, "platform", "win32"):
            caps2 = power.build_host_caps("live", net, sysinfo2)
        self.assertIn("hibernate", caps2["actions"])

    def test_normalize_mac(self):
        self.assertEqual(power.normalize_mac("aa-bb-cc-dd-ee-ff"), "AA:BB:CC:DD:EE:FF")
        self.assertEqual(power.normalize_mac(""), "")
        self.assertEqual(power.normalize_mac("00:00:00:00:00:00"), "")


class ExecutorTests(unittest.TestCase):
    def test_executor_off_and_simulate_never_calls_system(self):
        calls = []
        with mock.patch.object(power, "_run_hidden", side_effect=lambda *a, **k: calls.append(a)):
            self.assertEqual(power.WindowsPowerExecutor("off").execute("shutdown")[1], "power_disabled")
            ok, err, _msg = power.WindowsPowerExecutor("simulate").execute("shutdown")
        self.assertTrue(ok)
        self.assertEqual(err, "")
        self.assertEqual(calls, [])
        self.assertEqual(power.WindowsPowerExecutor("simulate").execute("format")[1], "unsupported_action")

    def test_executor_live_shutdown_whitelist_has_no_force(self):
        exe = power.WindowsPowerExecutor("live")
        proc = mock.Mock(returncode=0, stdout=b"", stderr=b"")
        with mock.patch.object(power.sys, "platform", "win32"), \
             mock.patch.object(exe, "acquire_shutdown_privilege", return_value=(True, "")), \
             mock.patch.object(power, "_run_hidden", return_value=proc) as run:
            ok, err, _ = exe.execute("shutdown")
        self.assertTrue(ok)
        self.assertEqual(err, "")
        argv = run.call_args.args[0]
        self.assertEqual(argv[-3:], ["/s", "/t", "0"])
        self.assertNotIn("/f", argv)
        self.assertGreaterEqual(run.call_args.kwargs.get("creationflags", 0), 0)
        with mock.patch.object(power.sys, "platform", "win32"), \
             mock.patch.object(exe, "acquire_shutdown_privilege", return_value=(True, "")), \
             mock.patch.object(power, "_run_hidden", return_value=proc) as run:
            self.assertTrue(exe.execute("reboot")[0])
        self.assertEqual(run.call_args.args[0][-3:], ["/r", "/t", "0"])
        self.assertNotIn("/f", run.call_args.args[0])

    def test_executor_live_privilege_and_exit_code_failures(self):
        exe = power.WindowsPowerExecutor("live")
        with mock.patch.object(power.sys, "platform", "win32"), \
             mock.patch.object(exe, "acquire_shutdown_privilege", return_value=(False, "无权限")), \
             mock.patch.object(power, "_run_hidden") as run:
            ok, err, msg = exe.execute("shutdown")
        self.assertFalse(ok)
        self.assertEqual(err, "privilege_required")
        self.assertTrue(msg)
        self.assertFalse(run.called)
        bad = mock.Mock(returncode=5, stdout=b"", stderr=b"denied")
        with mock.patch.object(power.sys, "platform", "win32"), \
             mock.patch.object(exe, "acquire_shutdown_privilege", return_value=(True, "")), \
             mock.patch.object(power, "_run_hidden", return_value=bad):
            ok, err, msg = exe.execute("shutdown")
        self.assertFalse(ok)
        self.assertEqual(err, "os_command_failed")
        self.assertIn("5", msg)

    def test_executor_hibernate_not_enabled(self):
        exe = power.WindowsPowerExecutor("live", power.SystemPowerInfo(sleep_available=True, hibernation_enabled=False))
        self.assertEqual(exe.execute("hibernate")[1], "hibernate_not_enabled")


class CommandLayerTests(unittest.TestCase):
    def make_layer(self, mode="live", caps=None, executor=None, time_scale=0.01, min_delay=0, max_delay=120, default_delay=15):
        exe = executor or FakeExecutor()
        layer = power.PowerCommandLayer(
            mode,
            caps if caps is not None else ALL_ACTIONS_CAPS,
            exe,
            min_delay=min_delay,
            max_delay=max_delay,
            default_delay=default_delay,
            time_scale=time_scale,
        )
        return layer, exe

    def test_accepted_countdown_executing_flow_shutdown(self):
        exe = FakeExecutor((True, "", ""))
        layer, _ = self.make_layer(executor=exe, min_delay=0, time_scale=0.05)
        col = Collector(wait_for="executing")
        layer.handle_message(make_cmd("req-1", "shutdown", delay=1), col.emit)
        self.assertTrue(col.wait())
        self.assertEqual(exe.calls, ["shutdown"])
        statuses = [e for e in col.events if e.get("type") == "power_ack"]
        self.assertEqual([e.get("status") for e in statuses], ["accepted", "executing"])
        self.assertEqual(statuses[0].get("delaySec"), 1)
        self.assertTrue(any(e.get("type") == "power_countdown" for e in col.events))
        self.assertTrue(layer.is_busy())  # 关机后保持 busy

    def test_lock_immediate_and_busy_releases(self):
        exe = FakeExecutor((True, "", ""))
        layer, _ = self.make_layer(executor=exe, min_delay=0, time_scale=0.01)
        col = Collector(wait_for="executing")
        layer.handle_message(make_cmd("req-lock", "lock", delay=30), col.emit)
        self.assertTrue(col.wait())
        deadline = time.time() + 2
        while layer.is_busy() and time.time() < deadline:
            time.sleep(0.02)
        self.assertEqual(exe.calls, ["lock"])
        accepted = col.find(type="power_ack", status="accepted")[0]
        self.assertEqual(accepted["delaySec"], 0)
        self.assertFalse(layer.is_busy())

    def test_validation_rejections(self):
        layer, _ = self.make_layer(mode="off")
        col = Collector()
        layer.handle_message(make_cmd("req-off", "shutdown"), col.emit)
        self.assertEqual(col.find(type="power_ack")[-1]["errorCode"], "power_disabled")

        layer, _ = self.make_layer(mode="live", caps={"actions": ["lock"]})
        col = Collector()
        layer.handle_message(make_cmd("req-hib", "hibernate"), col.emit)
        self.assertEqual(col.find(type="power_ack")[-1]["errorCode"], "hibernate_not_enabled")
        col = Collector()
        layer.handle_message(make_cmd("bad id!", "lock"), col.emit)
        self.assertEqual(col.find(type="power_ack")[-1]["errorCode"], "invalid_request")
        col = Collector()
        layer.handle_message(make_cmd("req-intent", "lock", intent="bad intent"), col.emit)
        self.assertEqual(col.find(type="power_ack")[-1]["errorCode"], "intent_invalid")
        col = Collector()
        layer.handle_message(make_cmd("req-expired", "lock", expires_delta_ms=-1), col.emit)
        self.assertEqual(col.find(type="power_ack")[-1]["errorCode"], "intent_expired")
        col = Collector()
        layer.handle_message(make_cmd("req-unknown", "explode"), col.emit)
        self.assertEqual(col.find(type="power_ack")[-1]["errorCode"], "unsupported_action")
        col = Collector()
        layer2, _ = self.make_layer(mode="live")
        bad_delay = make_cmd("req-delay", "shutdown")
        bad_delay["delaySec"] = "abc"
        layer2.handle_message(bad_delay, col.emit)
        self.assertEqual(col.find(type="power_ack")[-1]["errorCode"], "invalid_request")

    def test_busy_duplicate_and_intent_used(self):
        exe = FakeExecutor((True, "", ""))
        layer, _ = self.make_layer(executor=exe, min_delay=100, max_delay=100, default_delay=100, time_scale=0.01)
        col = Collector()
        layer.handle_message(make_cmd("req-a", "shutdown", delay=100), col.emit)
        self.assertTrue(layer.is_busy())
        col2 = Collector()
        layer.handle_message(make_cmd("req-b", "shutdown", delay=100), col2.emit)
        self.assertEqual(col2.find(type="power_ack")[-1]["errorCode"], "device_busy")
        col_dup = Collector()
        layer.handle_message(make_cmd("req-a", "shutdown", delay=100), col_dup.emit)
        self.assertEqual([e["status"] for e in col_dup.find(type="power_ack")], ["accepted"])
        self.assertTrue(col_dup.find(type="power_countdown"))
        col_cancel = Collector()
        layer.handle_message({"type": "power_cancel", "requestId": "req-a"}, col_cancel.emit)
        self.assertTrue(col_cancel.find(type="power_ack", status="cancelled"))
        self.assertTrue(col_cancel.find(type="power_cancelled"))
        self.assertGreaterEqual(exe.aborted, 1)
        self.assertEqual(exe.calls, [])
        col_done = Collector()
        layer.handle_message(make_cmd("req-a", "shutdown", delay=100), col_done.emit)
        self.assertEqual(col_done.find(type="power_ack")[-1]["errorCode"], "intent_used")

    def test_cancel_unknown_and_too_late(self):
        layer, _ = self.make_layer(mode="live", time_scale=0.05)
        col = Collector()
        layer.handle_message({"type": "power_cancel", "requestId": "nope"}, col.emit)
        self.assertEqual(col.find(type="power_ack")[-1]["errorCode"], "no_active_request")
        exe = FakeExecutor((True, "", ""))
        exe.blocking = True
        exe.release.clear()
        layer, _ = self.make_layer(executor=exe, time_scale=0.01, min_delay=0)
        started = Collector(wait_for="executing")
        layer.handle_message(make_cmd("req-slow", "shutdown", delay=0), started.emit)
        self.assertTrue(started.wait())
        col_late = Collector()
        layer.handle_message({"type": "power_cancel", "requestId": "req-slow"}, col_late.emit)
        self.assertEqual(col_late.find(type="power_ack")[-1]["errorCode"], "too_late")
        exe.release.set()

    def test_failed_execution_releases_busy(self):
        exe = FakeExecutor((False, "privilege_required", "当前用户没有关机权限"))
        layer, _ = self.make_layer(executor=exe, min_delay=0, time_scale=0.01)
        col = Collector(wait_for="failed")
        layer.handle_message(make_cmd("req-fail", "shutdown", delay=0), col.emit)
        self.assertTrue(col.wait())
        failed = col.find(type="power_ack", status="failed")[0]
        self.assertEqual(failed["errorCode"], "privilege_required")
        self.assertFalse(layer.is_busy())
        col_again = Collector()
        layer.handle_message(make_cmd("req-fail", "shutdown", delay=0), col_again.emit)
        self.assertEqual(col_again.find(type="power_ack")[-1]["errorCode"], "intent_used")

    def test_close_cancels_timer_and_caps_probe(self):
        layer, exe = self.make_layer(mode="simulate", min_delay=100, max_delay=100, default_delay=100, time_scale=0.01)
        col = Collector()
        layer.handle_message(make_cmd("req-close", "shutdown", delay=100), col.emit)
        layer.close()
        time.sleep(0.15)
        self.assertEqual(exe.calls, [])
        self.assertFalse(layer.is_busy())
        probe = Collector()
        layer.handle_message({"type": "host_caps_probe"}, probe.emit)
        self.assertEqual(probe.events[0], ALL_ACTIONS_CAPS)


class WolTests(unittest.TestCase):
    def test_magic_packet_simulate_off_invalid(self):
        self.assertEqual(power.send_magic_packets("00:00:00:00:00:00", mode="simulate")["error"], "invalid_mac")
        self.assertEqual(power.send_magic_packets("AA:BB:CC:DD:EE:FF", mode="off")["error"], "power_disabled")
        net = power.NetworkInfo(interfaces=[{"adapter": "Ethernet", "ipv4": "192.168.1.5", "broadcast": "192.168.1.255"}])
        result = power.send_magic_packets("AA:BB:CC:DD:EE:FF", mode="simulate", network=net)
        self.assertTrue(result["ok"])
        self.assertEqual(result["sentInterfaces"], ["Ethernet"])

    def test_magic_packet_live_payload_and_interfaces(self):
        net = power.NetworkInfo(
            adapter="Ethernet",
            ipv4="192.168.1.5",
            broadcast="192.168.1.255",
            lan_id="x" * 32,
            interfaces=[{"adapter": "Ethernet", "ipv4": "192.168.1.5", "broadcast": "192.168.1.255"}],
        )
        sent_packets = []

        class FakeSocket:
            def __init__(self, *a, **k):
                self.closed = False

            def setsockopt(self, *a, **k):
                pass

            def bind(self, addr):
                self.bound = addr

            def sendto(self, payload, dest):
                sent_packets.append((payload, dest))

            def close(self):
                self.closed = True

        with mock.patch.object(power.socket, "socket", FakeSocket):
            result = power.send_magic_packets("aa:bb:cc:dd:ee:ff", "192.168.1.255", "live", net)
        self.assertTrue(result["ok"])
        self.assertEqual(result["mac"], "AA:BB:CC:DD:EE:FF")
        self.assertIn("Ethernet", result["sentInterfaces"])
        self.assertGreaterEqual(len(sent_packets), 2)
        payload, dest = sent_packets[0]
        self.assertEqual(len(payload), 102)
        self.assertEqual(payload[:6], b"\xff" * 6)
        self.assertEqual(payload[6:12], bytes.fromhex("AABBCCDDEEFF"))
        self.assertEqual(dest[1], 9)

    def test_magic_packet_live_all_send_failed(self):
        net = power.NetworkInfo(interfaces=[{"adapter": "Ethernet", "ipv4": "192.168.1.5", "broadcast": "192.168.1.255"}])

        class BadSocket:
            def __init__(self, *a, **k):
                pass

            def setsockopt(self, *a, **k):
                pass

            def bind(self, *a, **k):
                pass

            def sendto(self, *a, **k):
                raise OSError("network down")

            def close(self):
                pass

        with mock.patch.object(power.socket, "socket", BadSocket):
            result = power.send_magic_packets("AA:BB:CC:DD:EE:FF", mode="live", network=net)
        self.assertFalse(result["ok"])
        self.assertEqual(result["error"], "relay_failed")


class CredStoreTests(unittest.TestCase):
    def test_dpapi_roundtrip_and_migrate(self):
        import cred_store
        import tempfile

        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "cred.json"
            path.write_text(json.dumps({"hostTokenMode": True, "hostToken": "secret", "powerMode": "off"}), encoding="utf-8")
            self.assertEqual(cred_store.migrate_plaintext(path), "migrated")
            raw = path.read_text(encoding="utf-8")
            self.assertIn('"dpapi": 1', raw)
            self.assertNotIn("secret", raw)
            loaded = cred_store.load_cred(path)
            self.assertEqual(loaded["hostToken"], "secret")
            cred_store.save_cred({**loaded, "powerMode": "simulate"}, path)
            self.assertEqual(cred_store.load_cred(path)["powerMode"], "simulate")
            self.assertEqual(cred_store.migrate_plaintext(path), "already_encrypted")


if __name__ == "__main__":
    unittest.main(verbosity=2)