# Contributing to Flutter Version Switcher

Thank you for your interest in contributing! this document explains the project structure and how the core features work to help you understand the codebase.

## 📂 Project Structure

- **`src/extension.ts`**: The core logic file. It contains the `activate` function and all command implementations.
  - `flutterSwitcher.switch`: Logic to list git tags and checkout.
  - `flutterSwitcher.install`: Logic to `git clone` flutter.
  - `flutterSwitcher.setup`: Logic to update `dart.flutterSdkPath`.
  - `flutterSwitcher.recommend`: Logic to fetch release metadata and check compatibility.
- **`package.json`**: Defines the VS Code extension manifest (activation events, commands, dependencies).
- **`tsconfig.json`**: TypeScript configuration.

## 🛠 Core Mechanics

### 1. SDK Detection (`getFlutterSdkPath`)
The extension detects the Flutter SDK in this order:
1.  **VS Code Config**: Checks `dart.flutterSdkPath` setting first.
2.  **System PATH**: Uses `where flutter` (Windows) or `which flutter` (Linux/Mac).
3.  **Realpath Resolution**: It resolves symlinks to find the actual installation directory (critical for `git` operations).

### 2. Version Switching
We use **Git Tags** to manage versions.
- **Listing**: Runs `git tag -l` in the SDK folder.
- **Switching**: Runs `git checkout <version>` (e.g., `3.10.0`).
- **Safety**: Before switching, we run `git status --porcelain` to ensure there are no uncommitted changes in the SDK which could be lost or cause conflicts.

### 3. Recommendation System
The "Recommend Best SDK" feature works by:
1.  **Parsing `pubspec.yaml`**: Reads the `environment.sdk` constraint from the current project.
2.  **Fetching Metadata**: Downloads the official Flutter release JSON based on the OS:
    - Windows: `https://storage.googleapis.com/flutter_infra_release/releases/releases_windows.json`
    - MacOS: `https://storage.googleapis.com/flutter_infra_release/releases/releases_macos.json`
    - Linux: `https://storage.googleapis.com/flutter_infra_release/releases/releases_linux.json`
3.  **Matching**: Uses the `semver` library to filter releases that satisfy the project's Dart constraint. It prioritizes the latest **Stable** version.

## 🚀 Development Workflow

### Prerequisites
- Node.js (v16+)
- NPM

### Build & Run
1.  **Install Dependencies**:
    ```bash
    npm install
    ```
2.  **Compile**:
    ```bash
    npm run compile
    ```
3.  **Run in Debug Mode**:
    Press **F5** in VS Code. It opens a new window with the extension loaded.

### Packaging
To create a `.vsix` file for distribution:
```bash
npx vsce package
```
*Note: Make sure to update the `version` in `package.json` before publishing.*

## 🧪 Testing (Manual)
1.  **Install Command**: Delete/Rename your local flutter sdk (temp) and try installing via the extension.
2.  **Switch Command**: Try switching between stable and beta versions.
3.  **Recommend Command**: Open a project with old `environment: sdk: ">=2.12.0 <3.0.0"` and see if it recommends an appropriate version.
