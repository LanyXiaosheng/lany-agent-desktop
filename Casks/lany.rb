cask "lany" do
  arch arm: "arm64", intel: "x64"

  version "1.3.24"
  sha256 arm:   "fc707f290ff3b631b7b7947bf339885b61a43d2e89475997c125b61268ed4966",
         intel: "5f677c13a08f7a5740442e29d388285a86488c8c1f7aa5f10a8721a2c6ede8e4"

  url "https://github.com/LanyXiaosheng/lany-multi-agent-desktop/releases/download/v#{version}/lany-macos-#{arch}.dmg"
  name "Lany Agent"
  desc "IDE for orchestrating AI coding agents across terminals and worktrees"
  homepage "https://agent.lanyxiaosheng.com/"

  livecheck do
    url :url
    strategy :github_latest
  end

  # Let the in-app updater own updates between brew upgrades.
  auto_updates true
  conflicts_with cask: "lany@rc"
  depends_on macos: :ventura

  app "Lany Agent.app"

  # Expose the symlink-resolving bundled CLI on PATH so headless hosts can use lany serve without the in-app installer.
  binary "#{appdir}/Lany Agent.app/Contents/Resources/bin/lany"

  # depends_on can't say 13.4, and Homebrew upgrades auto_updates casks past the in-app updater's macOS gate.
  preflight_steps do
    run "/bin/sh", args: [
      "-c",
      'case "$(/usr/bin/sw_vers -productVersion)" in 13|13.[0-3]|13.[0-3].*) ' \
      'echo "Lany needs macOS 13.4 or later. Update macOS to upgrade Lany." >&2; exit 1;; esac',
    ]
  end

  # Zap app-created ~/.lany and Electron userData for a clean uninstall.
  zap trash: [
    "~/.lany",
    "~/Library/Application Support/Lany",
    "~/Library/Caches/com.lany.agent",
    "~/Library/Caches/com.lany.agent.ShipIt",
    "~/Library/HTTPStorages/com.lany.agent",
    "~/Library/Preferences/com.lany.agent.plist",
    "~/Library/Saved Application State/com.lany.agent.savedState",
  ]
end
