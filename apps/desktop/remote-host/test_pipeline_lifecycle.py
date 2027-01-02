# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
"""采集管线 stop() 超时处置回归测试。

运行：python -m unittest apps/desktop/remote-host/test_pipeline_lifecycle.py -v
"""
from __future__ import annotations

import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import host  # noqa: E402


class StalledPipelineStopActionTest(unittest.TestCase):
    def test_dxgi_stuck_without_viewer_exits_process_for_clean_restart(self):
        self.assertEqual(host.stalled_pipeline_stop_action("capture", True, False, True), "exit")

    def test_import_wait_detaches_without_restarting_process(self):
        self.assertEqual(host.stalled_pipeline_stop_action("import", True, False, True), "detach_import")

    def test_reconnected_viewer_keeps_process_alive(self):
        self.assertEqual(host.stalled_pipeline_stop_action("capture", True, True, True), "keep")

    def test_replaced_pipeline_keeps_process_alive(self):
        self.assertEqual(host.stalled_pipeline_stop_action("capture", True, False, False), "keep")

    def test_dead_thread_after_non_import_phase_still_exits_when_alone(self):
        self.assertEqual(host.stalled_pipeline_stop_action("privacy", False, False, True), "exit")


if __name__ == "__main__":
    unittest.main()
