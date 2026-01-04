# Flutter Version Switcher for VS Code

Effortlessly manage your Flutter SDK versions directly from VS Code. Whether you need to switch between stable and beta channels, test against an older version, or set up a fresh environment, this extension handles it safely using Git.

## 🚀 Features

### 1. 🔀 Switch Versions (`Flutter: Switch SDK Version`)
Instantly switch your active Flutter SDK to any version available in your git history.
- **Auto-Discovery**: Lists all versions (git tags) from your installed SDK.
- **Safety Checks**: Prevents switching if you have uncommitted changes in your SDK to avoid data loss.
- **Auto-Doctor**: Runs `flutter doctor` immediately after switching.
  ![flutter sdk change](https://github.com/user-attachments/assets/cf029a58-f41b-4c35-820b-9652e30c4c11)

### 2. ✨ Smart Recommendation (`Flutter: Recommend Best SDK`)
Not sure which Flutter version to use for a project?
- **Analysis**: Reads your project's `pubspec.yaml` to understand its Dart constraints.
- **Matrix Check**: Fetches official release data from Google to find the **best stable version** that matches your project.
- **One-Click Fix**: If you are on an incompatible version, it offers to switch you to the correct one instantly.
![flutter best sdk recommendation](https://github.com/user-attachments/assets/e9eb2ad9-5e46-4f92-93e8-07865de983c3)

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

