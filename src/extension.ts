import * as vscode from 'vscode';
import * as cp from 'child_process';
import * as path from 'path';
import * as fs from 'fs';
import axios from 'axios';
import * as semver from 'semver';
import * as os from 'os';

export function activate(context: vscode.ExtensionContext) {
	console.log('Congratulations, your extension "flutter-version-switcher" is now active!');

	const disposable = vscode.commands.registerCommand('flutterSwitcher.switch', async () => {
		try {
			// 1. Get Current Version and SDK Path
			const currentVersionObj = await getFlutterVersion();
			const currentVersion = currentVersionObj.flutterVersion;
			const sdkPath = await getFlutterSdkPath();

			// 2. Fetch all available versions (tags)
			const versions = await getVersions(sdkPath);

			// 3. Prepare Items for QuickPick
			// Put current version at the top if it exists in the list
			const otherVersions = versions.filter(v => v !== currentVersion && v !== `v${currentVersion}`);

			const items: vscode.QuickPickItem[] = [
				{ label: currentVersion, description: '(Current)', picked: true },
				...otherVersions.map(v => ({ label: v }))
			];

			// 4. Show QuickPick
			const selected = await vscode.window.showQuickPick(items, {
				placeHolder: `Select Flutter SDK Version (Current: ${currentVersion})`
			});

			if (selected) {
				// 5. Perform Switch
				if (selected.label === currentVersion) {
					vscode.window.showInformationMessage('You are already on this version.');
					return;
				}
				await switchSdk(sdkPath, selected.label);
			}

		} catch (error) {
			if (error instanceof Error) {
				vscode.window.showErrorMessage(`Error: ${error.message}`);
			} else {
				vscode.window.showErrorMessage(`Error: ${String(error)}`);
			}
		}
	});

	context.subscriptions.push(disposable);

	// Implement Install Command
	const installDisposable = vscode.commands.registerCommand('flutterSwitcher.install', async () => {
		try {
			// 1. Select Installation Directory
			const options: vscode.OpenDialogOptions = {
				canSelectFiles: false,
				canSelectFolders: true,
				canSelectMany: false,
				openLabel: 'Select Installation Folder'
			};
			const folderUri = await vscode.window.showOpenDialog(options);

			if (!folderUri || folderUri.length === 0) {
				return;
			}

			const installPath = folderUri[0].fsPath;

			// 1.5 Select Channel
			const channelItems = ['stable', 'beta', 'master'];
			const selectedChannel = await vscode.window.showQuickPick(channelItems, {
				placeHolder: 'Select Flutter Channel to install'
			});

			if (!selectedChannel) {
				return;
			}

			const flutterRepoUrl = 'https://github.com/flutter/flutter.git';

			// 2. Clone Flutter
			await vscode.window.withProgress({
				location: vscode.ProgressLocation.Notification,
				title: `Cloning Flutter SDK (${selectedChannel})...`,
				cancellable: false
			}, async (progress) => {
				progress.report({ message: `Cloning from ${selectedChannel} branch...` });
				// Clone into 'flutter' subdirectory
				try {
					await execShell(`git clone -b ${selectedChannel} ${flutterRepoUrl} flutter`, { cwd: installPath });
				} catch (e: any) {
					throw new Error(`Git clone failed: ${e.message || e}`);
				}

				const newSdkPath = path.join(installPath, 'flutter');

				// 3. Offer Setup
				const selection = await vscode.window.showInformationMessage(
					`Flutter installed successfully at ${newSdkPath}. Do you want to set this as your Flutter SDK in VS Code?`,
					'Yes', 'No'
				);

				if (selection === 'Yes') {
					await updateFlutterConfig(newSdkPath);
				}
			});

		} catch (error: any) {
			vscode.window.showErrorMessage(`Installation failed: ${error.message}`);
		}
	});

	context.subscriptions.push(installDisposable);

	// Implement Setup Command
	const setupDisposable = vscode.commands.registerCommand('flutterSwitcher.setup', async () => {
		try {
			// 1. Select SDK Directory
			const options: vscode.OpenDialogOptions = {
				canSelectFiles: false,
				canSelectFolders: true,
				canSelectMany: false,
				openLabel: 'Select Flutter SDK Root'
			};
			const folderUri = await vscode.window.showOpenDialog(options);

			if (!folderUri || folderUri.length === 0) {
				return;
			}

			const sdkPath = folderUri[0].fsPath;

			// Verify it looks like a flutter sdk
			if (!fs.existsSync(path.join(sdkPath, 'bin', 'flutter'))) {
				vscode.window.showErrorMessage('Selected folder does not look like a Flutter SDK (bin/flutter not found).');
				return;
			}

			// 2. Update Config
			await updateFlutterConfig(sdkPath);

		} catch (error: any) {
			vscode.window.showErrorMessage(`Setup failed: ${error.message}`);
		}
	});

	context.subscriptions.push(setupDisposable);

	// Implement Recommend Command
	const recommendDisposable = vscode.commands.registerCommand('flutterSwitcher.recommend', async () => {
		try {
			// 1. Find pubspec.yaml
			const workspaceFolders = vscode.workspace.workspaceFolders;
			if (!workspaceFolders || workspaceFolders.length === 0) {
				vscode.window.showErrorMessage('No workspace open. Cannot find pubspec.yaml.');
				return;
			}
			const rootPath = workspaceFolders[0].uri.fsPath;
			const pubspecPath = path.join(rootPath, 'pubspec.yaml');

			if (!fs.existsSync(pubspecPath)) {
				vscode.window.showErrorMessage('pubspec.yaml not found in workspace root.');
				return;
			}

			// 2. Parse pubspec.yaml
			const pubspecContent = fs.readFileSync(pubspecPath, 'utf8');
			// Simple regex parse to avoid heavy deps if possible, but we installed js-yaml so let's use it if we imported it.
			// Since we need to add imports, we'll do that in a separate edit or use require here if TS allows.
			// Let's use robust regex for now as top-level imports are cleaner to add separately check imports.
			// Regex for:   sdk: ">=2.17.0 <3.0.0"  or   sdk: ^2.17.0
			const sdkMatch = pubspecContent.match(/sdk:\s*['"]?([^'"\n]+)['"]?/);

			if (!sdkMatch) {
				vscode.window.showErrorMessage('Could not find "environment: sdk" constraint in pubspec.yaml.');
				return;
			}
			const sdkConstraint = sdkMatch[1].trim();

			// 3. Fetch Flutter Releases
			await vscode.window.withProgress({
				location: vscode.ProgressLocation.Notification,
				title: 'Fetching available Flutter versions...',
				cancellable: false
			}, async (progress) => {
				const platform = os.platform();
				let releaseUrl = 'https://storage.googleapis.com/flutter_infra_release/releases/releases_linux.json';

				if (platform === 'darwin') {
					releaseUrl = 'https://storage.googleapis.com/flutter_infra_release/releases/releases_macos.json';
				} else if (platform === 'win32') {
					releaseUrl = 'https://storage.googleapis.com/flutter_infra_release/releases/releases_windows.json';
				}

				const response = await axios.get(releaseUrl);
				const data = response.data;
				const releases = data.releases as Array<{ version: string, channel: string, dart_sdk_version?: string }>;

				// 4. Find candidates compatible with sdkConstraint
				// Filter for stable channel matching constraint
				const start = Date.now();
				const compatible = releases.filter(r => {
					if (r.channel !== 'stable') return false;
					if (!r.dart_sdk_version) return false;
					// Check compatibility
					return semver.satisfies(r.dart_sdk_version, sdkConstraint);
				});

				if (compatible.length === 0) {
					vscode.window.showWarningMessage(`No stable Flutter versions found matching Dart constraint: ${sdkConstraint}`);
					return;
				}

				// Sort by version descending (releases usually ordered but let's be safe)
				// actually the JSON is usually ordered recent first.
				const bestMatch = compatible[0];

				// 5. Compare with current
				const current = await getFlutterVersion();
				const isCurrentCompatible = semver.satisfies(current.dartVersion, sdkConstraint);

				let msg = `Best Match: Flutter ${bestMatch.version} (Dart ${bestMatch.dart_sdk_version}).`;
				if (bestMatch.version === current.flutterVersion) {
					msg += ` You are currently using this version. Good job!`;
					if (isCurrentCompatible) {
						msg += ` Matrix Safe: YES.`;
					}
					vscode.window.showInformationMessage(msg);
				} else {
					if (!isCurrentCompatible) {
						msg = `WARNING: Your current Flutter ${current.flutterVersion} (Dart ${current.dartVersion}) is INCOMPATIBLE with ${sdkConstraint}. ` + msg;
					} else {
						msg += ` Your current version is also compatible.`;
					}

					const action = await vscode.window.showInformationMessage(msg, 'Switch to Best Match');
					if (action === 'Switch to Best Match') {
						const sdkPath = await getFlutterSdkPath();
						// Check if version exists locally
						const localVersions = await getVersions(sdkPath);
						// JSON version might start with 'v' or not. git tags usually have 'v'? 
						// release json has '3.0.0', git tag '3.0.0' or 'v3.0.0'.
						// We need to normalize.
						const targetTag = localVersions.find(v => v === bestMatch.version || v === `v${bestMatch.version}`);

						if (targetTag) {
							await switchSdk(sdkPath, targetTag);
						} else {
							// If not local, we might need to fetch?
							// Simple switchSdk does checkout. if tag doesn't exist, git checkout fails unless we fetch.
							// Usually 'git tag -l' shows what we have. 
							// If we want to support remote tags, we should 'git fetch --tags' first.
							// For now, if not found locally, warn user.
							const fetchMsg = await vscode.window.showWarningMessage(
								`Version ${bestMatch.version} is not in your local cache. Run 'git fetch --tags' in SDK?`,
								'Yes', 'No'
							);
							if (fetchMsg === 'Yes') {
								await execShell('git fetch --tags', { cwd: sdkPath });
								await switchSdk(sdkPath, bestMatch.version); // hope it finds it now
							}
						}
					}
				}
			});

		} catch (error: any) {
			vscode.window.showErrorMessage(`Recommendation failed: ${error.message}`);
		}
	});

	context.subscriptions.push(recommendDisposable);
}

async function updateFlutterConfig(newPath: string) {
	try {
		const config = vscode.workspace.getConfiguration('dart');
		const currentPath = config.get<string>('flutterSdkPath');

		if (currentPath !== newPath) {
			await config.update('flutterSdkPath', newPath, vscode.ConfigurationTarget.Global);
			vscode.window.showInformationMessage(`Switched SDK to: ${newPath}`);
		}
	} catch (e: any) {
		throw new Error(`Failed to update config: ${e.message}`);
	}
}

// Logic to switch SDK safely using Git Worktrees
async function switchSdk(sdkPath: string, version: string) {
	// 1. Resolve Flutter git repository root
	const repoRoot = await getRepoRoot(sdkPath);

	// 2. Prepare the versions directory
	const versionsDir = path.join(repoRoot, 'versions');
	if (!fs.existsSync(versionsDir)) {
		fs.mkdirSync(versionsDir, { recursive: true });
	}

	// 3. Normalize the target version
	const folderName = version.replace(/^v/, '');

	// 4. Compute the target worktree path
	const targetWorktreePath = path.join(versionsDir, folderName);

	// 5. Ensure the git tag exists locally
	if (!fs.existsSync(targetWorktreePath)) {
		await vscode.window.withProgress({
			location: vscode.ProgressLocation.Notification,
			title: `Fetching tags in ${repoRoot}...`,
			cancellable: false
		}, async () => {
			try {
				// Ignore failure but log warnings as per Step 5
				await execShell('git fetch --tags', { cwd: repoRoot });
			} catch (e: any) {
				console.warn('Git fetch tags failed', e);
			}
		});

		// 6. Create the worktree if missing
		await vscode.window.withProgress({
			location: vscode.ProgressLocation.Notification,
			title: `Creating worktree for ${version}...`,
			cancellable: false
		}, async (progress) => {
			progress.report({ message: 'git worktree add --detach...' });
			// Using --detach to avoid branch conflicts
			await execShell(`git worktree add --detach "${targetWorktreePath}" "${version}"`, { cwd: repoRoot });
		});
	}

	// 7. Verify Flutter SDK structure
	const isWindows = os.platform() === 'win32';
	const binName = isWindows ? 'flutter.bat' : 'flutter';
	const flutterBinPath = path.join(targetWorktreePath, 'bin', binName);
	if (!fs.existsSync(flutterBinPath)) {
		throw new Error(`Flutter binary not found at ${flutterBinPath}. SDK structure is invalid.`);
	}

	// 8. Detect whether Flutter is already cached
	const toolStamp = path.join(targetWorktreePath, 'bin', 'cache', 'flutter_tools.stamp');
	const isCached = fs.existsSync(toolStamp);

	// 9. Run one-time initialization if needed
	if (!isCached) {
		await vscode.window.withProgress({
			location: vscode.ProgressLocation.Notification,
			title: `Initializing Flutter ${version} (one-time)...`,
			cancellable: false
		}, async (progress) => {
			progress.report({ message: 'Running flutter precache...' });
			try {
				await execShell(`"${flutterBinPath}" precache`, { cwd: targetWorktreePath });
			} catch (e: any) {
				// Handle errors gracefully and warn the user
				vscode.window.showWarningMessage(`Flutter precache warning: ${e.message}`);
			}
		});
	}

	// 10. Update global Flutter symlink
	const currentSymlinkPath = path.join(repoRoot, 'current');
	try {
		if (fs.existsSync(currentSymlinkPath)) {
			// Remove existing symlink or junction
			fs.rmSync(currentSymlinkPath, { recursive: true, force: true });
		}
		// Create new symlink pointing to target worktree
		const type = isWindows ? 'junction' : 'dir';
		fs.symlinkSync(targetWorktreePath, currentSymlinkPath, type);
	} catch (e: any) {
		console.error('Symlink update failed', e);
		vscode.window.showWarningMessage(`Failed to update global symlink: ${e.message}`);
	}

	// 11. Update VS Code Flutter SDK path
	const config = vscode.workspace.getConfiguration('dart');
	const currentVscodePath = config.get<string>('flutterSdkPath');

	// Use the symlink path for global switch consistency
	if (currentVscodePath !== currentSymlinkPath) {
		await config.update('flutterSdkPath', currentSymlinkPath, vscode.ConfigurationTarget.Global);
		vscode.window.showInformationMessage(`Switched to Flutter ${version} (Global Path: ${currentSymlinkPath})`);
	} else {
		vscode.window.showInformationMessage(`Switched to Flutter ${version}`);
	}

	// 12. Skip expensive operations (Do not run doctor, clean, or force reload)
}

async function getRepoRoot(cwd: string): Promise<string> {
	try {
		// Prefer git rev-parse --show-toplevel as requested.
		const output = await execShell('git rev-parse --show-toplevel', { cwd });
		const root = output.trim();

		// Handle case where we are already inside a version worktree: .../versions/x.y.z
		// We want the main repo root (parent of 'versions').
		const parent = path.dirname(root);
		if (path.basename(parent) === 'versions') {
			return path.dirname(parent);
		}

		return root;
	} catch (e) {
		throw new Error(`Current SDK path is not a git repository or could not determine root: ${cwd}`);
	}
}

// Helper to execute terminal commands
function execShell(cmd: string, options: cp.ExecOptions = {}): Promise<string> {
	return new Promise((resolve, reject) => {
		cp.exec(cmd, options, (err, stdout, stderr) => {
			if (err) {
				return reject(err);
			}
			resolve(String(stdout));
		});
	});
}

// Get Flutter SDK Path
async function getFlutterSdkPath(): Promise<string> {
	// 1. Check VS Code Config
	const config = vscode.workspace.getConfiguration('dart');
	const configPath = config.get<string>('flutterSdkPath');
	const isWindows = os.platform() === 'win32';

	if (configPath) {
		if (fs.existsSync(configPath)) {
			return configPath;
		}
	}

	// 2. Fallback to PATH
	const cmd = isWindows ? 'where flutter' : 'which flutter';
	try {
		const output = (await execShell(cmd)).trim();
		if (output) {
			const lines = output.split(/[\r\n]+/);
			// 'where' on Windows might return multiple lines, take the first one
			const binPath = lines[0].trim();
			// Resolve symlinks
			const realBinPath = await fs.promises.realpath(binPath);
			return path.dirname(path.dirname(realBinPath));
		}
	} catch (e) {
		// Ignore error from 'which'/'where' if not found
	}

	throw new Error('Flutter SDK not found. Please install Flutter or configure "dart.flutterSdkPath".');
}

// Get and parse git tags
async function getVersions(sdkPath: string): Promise<string[]> {
	const output = await execShell('git tag -l', { cwd: sdkPath });

	const tags = output.split('\n')
		.map(t => t.trim())
		.filter(t => t.length > 0)
		// Filter for stable/beta lookalikes (e.g. 1.2.3, 3.10.0, v2.0.0)
		// You can adjust regex if you want to allow pre-releases or not
		.filter(t => /^[v]?\d+\.\d+\.\d+/.test(t));

	// Sort descending (latest first)
	return tags.sort((a, b) => compareVersions(b, a));
}

// Simple semver comparator
function compareVersions(v1: string, v2: string): number {
	const n1 = v1.replace(/^v/, '');
	const n2 = v2.replace(/^v/, '');

	const parts1 = n1.split(/[.-]/).map(p => Number(p)).filter(p => !isNaN(p));
	const parts2 = n2.split(/[.-]/).map(p => Number(p)).filter(p => !isNaN(p));

	for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
		const p1 = parts1[i] || 0;
		const p2 = parts2[i] || 0;
		if (p1 > p2) return 1;
		if (p1 < p2) return -1;
	}
	return 0;
}

async function getFlutterVersion(): Promise<{ flutterVersion: string; dartVersion: string }> {
	const sdkPath = await getFlutterSdkPath();
	const isWindows = os.platform() === 'win32';
	const binName = isWindows ? 'flutter.bat' : 'flutter';
	const flutterBin = path.join(sdkPath, 'bin', binName);

	// Execute using absolute path to avoid PATH issues
	// Wrap in quotes for spaces
	const output = await execShell(`"${flutterBin}" --version`);

	const flutterMatch = output.match(/Flutter\s+([\d.]+)/);
	const dartMatch = output.match(/Dart\s+([\d.]+)/);

	if (!flutterMatch || !dartMatch) {
		throw new Error('Could not parse Flutter or Dart version from output.');
	}

	return {
		flutterVersion: flutterMatch[1],
		dartVersion: dartMatch[1]
	};
}

export function deactivate() { }
