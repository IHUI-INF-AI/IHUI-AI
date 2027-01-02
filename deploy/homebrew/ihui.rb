# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


# IHUI AI CLI — Homebrew Formula
# 安装: brew tap IHUI-INF-AI/homebrew-ihui && brew install ihui
# 官方 tap: https://github.com/IHUI-INF-AI/homebrew-ihui

class Ihui < Formula
  desc "IHUI AI Coding Agent CLI"
  homepage "https://github.com/IHUI-INF-AI/IHUI-AI"
  version "1.0.0"
  license "MIT"

  on_macos do
    if Hardware::CPU.arm?
      url "https://github.com/IHUI-INF-AI/IHUI-AI/releases/download/cli-v1.0.0/ihui-macos-arm64.tar.gz"
      sha256 "fcc3c2a8552c54de951db953ea771c5db495865502bc24e891cfbb9bde4e6ee2"
    else
      url "https://github.com/IHUI-INF-AI/IHUI-AI/releases/download/cli-v1.0.0/ihui-macos-x64.tar.gz"
      sha256 "4e8c429f37c126cf1039dcf3f370037f0ded2e31972677fb05adffafbec73aac"
    end
  end

  on_linux do
    if Hardware::CPU.arm?
      url "https://github.com/IHUI-INF-AI/IHUI-AI/releases/download/cli-v1.0.0/ihui-linux-arm64.tar.gz"
      sha256 "6e81dd480ae9082108094cc40b11ece0dbf0d9010da86c2b74fa806a073dd588"
    else
      url "https://github.com/IHUI-INF-AI/IHUI-AI/releases/download/cli-v1.0.0/ihui-linux-x64.tar.gz"
      sha256 "651001c4e7d618cdade6f1b27d427a61c4e10efc60ecd4d92f96f0fefe5f202d"
    end
  end

  def install
    bin.install "ihui"
  end

  test do
    assert_match version.to_s, shell_output("#{bin}/ihui --version")
  end
end
