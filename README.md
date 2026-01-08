# Flutter Version Switcher for VS Code

Effortlessly manage your Flutter SDK versions directly from VS Code. Whether you need to switch between stable and beta channels, test against an older version, or set up a fresh environment, this extension handles it safely using Git.

## 🚀 Features

### 1. ⚡ Instant Version Switching (`Flutter: Switch SDK Version`)
Switch Flutter versions instantly without re-downloading artifacts or waiting for builds.
- **Git Worktrees**: Uses git worktrees to maintain separate, isolated folders for each version (e.g., `flutter/versions/3.13.2`).
- **Zero Cache Invalidation**: Switching doesn't touch your existing version's cache. Artifacts remain "warm" for when you switch back.
- **Auto-Provisioning**: Automatically fetches tags, creates worktrees, and runs `flutter precache` only once.
- **Non-Destructive**: Switch versions safely even if you have local changes in your current SDK.

### 2. ✨ Smart Recommendation (`Flutter: Recommend Best SDK`)
Not sure which Flutter version to use for a project?
- **Analysis**: Reads your project's `pubspec.yaml` to understand its Dart constraints.
- **Matrix Check**: Fetches official release data from Google to find the **best stable version** that matches your project.
- **One-Click Fix**: Instantly creates a worktree for the recommended version and switches you to it.

### 3. 📥 Install Flutter (`Flutter: Install SDK`)
Need a fresh SDK?
- **Easy Setup**: Clones the official Flutter repo to a folder of your choice.
- **Channel Selection**: Choose between `stable`, `beta`, or `master` channels.
- **Auto-Config**: Automatically sets up VS Code to use the newly installed SDK.

### 4. ⚙️ Easy Configuration (`Flutter: Reset SDK Path`)
- Quickly point VS Code (`dart.flutterSdkPath`) to a different Flutter installation.
- Validates that the selected folder is a valid Flutter SDK.

## 📦 Installation

1. Install via VS Code Marketplace (Coming Soon) or manually from VSIX.
2. Ensure you have **Git** installed and available in your PATH.

## 📖 Usage

1. Open the **Command Palette** (`Ctrl+Shift+P` or `Cmd+Shift+P`).
2. Type `Flutter:` to see available commands:
   - `Flutter: Switch SDK Version` - Change version.
   - `Flutter: Recommend Best SDK` - Check compatibility.
   - `Flutter: Install SDK` - Download fresh Flutter.
   - `Flutter: Reset SDK Path` - Change active SDK folder.

## 🔧 Developer Guide & Architecture

Want to contribute or understand how it works? 
check out [CONTRIBUTING.md](./CONTRIBUTING.md) for detailed architectural documentation.

### Quick Start
1. Clone the repo.
2. Run `npm install`.
3. Press `F5` to start debugging.

## License
MIT

