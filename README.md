# flutter-version-switcher README

# Flutter Version Switcher

Effortlessly switch between different Flutter SDK versions (stable, beta, dev, or specific versions) directly from VS Code. This extension leverages your local Flutter SDK's git tags to allow you to hop between versions without leaving your editor.

## Features

- **Auto-Detect SDK**: Automatically finds your Flutter SDK path using your system PATH.
- **Version Management**: Lists all available git tags (versions) from your Flutter SDK.
- **Safe Switching**: Checks for uncommitted changes in your SDK before switching to prevent data loss.
- **Instant Validation**: Runs `flutter doctor` automatically after switching to ensure your environment is healthy.
- **Quick Reload**: Prompts to reload VS Code to apply the new SDK version immediately.

## Requirements

- **Flutter SDK**: Must be installed and available in your system `PATH`.
- **Git**: The Flutter SDK must be a git repository (standard installation).
- **Permissions**: Write access to the Flutter SDK directory to perform `git checkout`.

## usage

1. Open the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`).
2. Type **Flutter: Switch SDK Version**.
3. Select the desired version from the list.
4. Wait for the switch to complete and reload the window when prompted.

## Known Issues

- Switching versions may take a few moments depending on your internet connection (if git needs to fetch) and disk speed.
- Ensure no other processes are locking the Flutter SDK files during the switch.

## Release Notes

* [Markdown Syntax Reference](https://help.github.com/articles/markdown-basics/)

**Enjoy!**
