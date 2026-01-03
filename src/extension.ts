import * as vscode from 'vscode';
import * as cp from 'child_process';
import * as path from 'path';
import * as fs from 'fs';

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
}

// Logic to switch SDK safely
async function switchSdk(sdkPath: string, version: string) {
	// 1. Check for uncommitted changes
	const isDirty = await checkGitDirty(sdkPath);
	if (isDirty) {
		const proceed = await vscode.window.showWarningMessage(
			'Your Flutter SDK has uncommitted changes. Switching versions might fail or mess up files. Proceed anyway?',
			'Yes', 'Cancel'
		);
		if (proceed !== 'Yes') {
			return;
		}
	}

	// 2. Switch with Progress
	await vscode.window.withProgress({
		location: vscode.ProgressLocation.Notification,
		title: `Switching Flutter SDK to ${version}...`,
		cancellable: false
	}, async (progress, token) => {
		// git checkout
		try {
			await execShell(`git checkout ${version}`, { cwd: sdkPath });
		} catch (e: any) {
			throw new Error(`Git checkout failed: ${e.message || e}`);
		}

		progress.report({ message: 'Running flutter doctor...' });

		// 3. Post-switch actions
		// run flutter doctor in a terminal so user sees it, or silently?
		// User request says "Run flutter doctor".
		// We'll spawn a terminal key to this task
		const term = vscode.window.createTerminal('Flutter Version Switcher');
		term.show();
		term.sendText('flutter doctor');

		// 4. Prompt Reload
		const selection = await vscode.window.showInformationMessage(
			`Switched to ${version}! You should reload VS Code to ensure extensions pick up the change.`,
			'Reload Window'
		);

		if (selection === 'Reload Window') {
			vscode.commands.executeCommand('workbench.action.reloadWindow');
		}
	});
}

async function checkGitDirty(sdkPath: string): Promise<boolean> {
	const output = await execShell('git status --porcelain', { cwd: sdkPath });
	return output.trim().length > 0;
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
	// 1. Find the binary
	const binPath = (await execShell('which flutter')).trim();
	if (!binPath) {
		throw new Error('Flutter binary not found in PATH');
	}

	// 2. Resolve symlinks (important on Linux)
	const realBinPath = await fs.promises.realpath(binPath);

	// 3. Go up from .../bin/flutter to SDK root
	// realBinPath = /path/to/flutter/bin/flutter
	// path.dirname = /path/to/flutter/bin
	// path.dirname = /path/to/flutter
	return path.dirname(path.dirname(realBinPath));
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
	const output = await execShell('flutter --version');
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
