# TrayHide – Minimal Windows 11 Minimize-to-Tray Utility

A lightweight Windows desktop utility that allows users to minimize supported application windows to the system tray without terminating their processes.

TrayHide runs silently in the background with no main window, using C#, .NET 8, WinForms (`NotifyIcon`), and documented Win32 APIs (`user32.dll` / `kernel32.dll`).

---

## Features

All items below are verified directly against the current C# source code:

- **Minimize application windows to the system tray** — hides eligible top-level windows from the Windows taskbar using `ShowWindow(hwnd, SW_HIDE)`.
- **Keep applications running in the background** — processes and background threads (such as audio playback) are never suspended or terminated when a window is hidden.
- **Restore hidden windows with preserved layout** — snapshots `WINDOWPLACEMENT` (normal bounds and maximized state via `IsZoomed`) and `GWL_EXSTYLE` before hiding, then restores the window to its prior position, size, and state (`SetWindowPlacement`, `ShowWindow`, `SetForegroundWindow`).
- **Multiple-window support without duplicate tray icons** — hidden windows are tracked per window handle (`HWND`) in `Dictionary<IntPtr, HiddenWindowEntry>`, allowing multiple windows of the same application (for example, multiple Notepad or File Explorer windows) to have independent tray icons while preventing duplicates for the same handle.
- **Dedicated per-window tray icon and menu** — each hidden window receives its own system tray icon (extracted via `WM_GETICON`, `GetClassLongPtr`, or `Icon.ExtractAssociatedIcon`, falling back to `SystemIcons.Application`), supporting left double-click to restore and a right-click menu (`Restore window`, `Close application window`).
- **Utility system tray context menu** — right-clicking TrayHide's own tray icon provides:
  - **Restore all windows** (displays the hidden window count when non-zero; disabled when none are hidden)
  - **Hidden applications** (submenu listing every hidden window title to restore individually)
  - **Start with Windows** (optional `HKCU` registry toggle, disabled by default unless already present in the current user's Run key)
  - **Exit** (unhooks listeners and automatically restores all hidden windows before exiting)
- **Windows Explorer restart handling** — registers the `TaskbarCreated` window message on a hidden top-level `NativeWindow` (`MessageSinkWindow`) and automatically re-registers TrayHide's icon and all hidden window tray icons if `explorer.exe` restarts.
- **Event-driven cleanup for closed or self-restored windows** — uses `SetWinEventHook` (`EVENT_OBJECT_DESTROY`, `EVENT_OBJECT_SHOW`), `Process.Exited`, and `IsWindow` checks on menu open to remove stale tray icons without polling timers.
- **Single-instance enforcement and emergency restoration** — uses a per-session named mutex (`Local\TrayHide_SingleInstance_Mutex_v1`) and attempts to restore all hidden windows on Windows shutdown (`WM_QUERYENDSESSION` / `WM_ENDSESSION`) or unhandled exceptions.
- **Standard user privileges only** — `app.manifest` declares `level="asInvoker"` (`uiAccess="false"`), requiring no administrator elevation.
- **Offline operation with no telemetry or analytics** — no network namespaces, outbound connections, update checks, or tracking code exist anywhere in the utility source.

### Planned / Not Currently Implemented

The following capabilities are **not** implemented in the current codebase:

- Global keyboard-only hotkeys (for example, `Win + Alt + M`) or custom shortcut configuration.
- Middle-click title-bar trigger.
- Per-application auto-minimize rules or configuration files.
- Minimizing elevated (Administrator) application windows from a standard-privilege TrayHide instance.

---

## How It Works

### Minimizing to the Tray vs. Terminating a Process

Terminating a process (`TerminateProcess` or closing an app via Task Manager) destroys its process memory, threads, open files, and active sessions (such as audio streams or unsaved documents).

TrayHide does not close, pause, or suspend the target application:

1. **Click detection (`MouseHookService.cs`)**: TrayHide installs a low-level mouse hook (`SetWindowsHookEx` with `WH_MOUSE_LL`). All mouse movement, scrolling, and left-click events pass straight through via `CallNextHookEx`. Only when `WM_RBUTTONDOWN` occurs does it check `GetAsyncKeyState(VK_SHIFT)`.
2. **Minimize button hit-testing (`Win32Api.cs`)**: If `Shift` is held during right-click, TrayHide resolves the top-level window (`WindowFromPoint` → `GetAncestor(GA_ROOT)`) and queries `WM_NCHITTEST` via `SendMessageTimeout` (`100 ms`, `SMTO_ABORTIFHUNG`) to check for `HTMINBUTTON` (`8`). For custom-drawn frames that return `HTCLIENT`, it falls back to `WM_GETTITLEBARINFOEX` and checks the minimize button rectangle (`rgrect[2]`).
3. **Asynchronous handoff (`MessageSinkWindow.cs`)**: To avoid blocking Windows input dispatch, the hook suppresses the right-click pair and posts a private message (`WM_TRAYHIDE_MINIMIZE`) asynchronously to a hidden `NativeWindow`.
4. **Validation and hiding (`WindowFilterPolicy.cs`, `WindowManager.cs`)**: TrayHide verifies the window is not a Windows shell surface (such as `Shell_TrayWnd`, `Progman`, `WorkerW`, or `NotifyIconOverflowWindow`), not a child or owned tool window, and not TrayHide's own process. It records `WINDOWPLACEMENT` and `GWL_EXSTYLE`, creates a dedicated WinForms `NotifyIcon`, and calls `ShowWindow(hwnd, SW_HIDE)`.
5. **Restoration (`WindowManager.cs`)**: On restore, TrayHide verifies `IsWindow(hwnd)`, restores `GWL_EXSTYLE` if altered, applies the saved `WINDOWPLACEMENT`, calls `ShowWindow` (`SW_SHOWMAXIMIZED` or `SW_SHOW`, plus `SW_RESTORE` if iconic), brings the window forward with `SetForegroundWindow`, and disposes the tray icon and cloned GDI icon handle.

---

## Keyboard and Mouse Shortcuts

Only the following interactions are implemented in the source code:

| Action | Verified Shortcut / Interaction |
| :--- | :--- |
| Minimize a window to the system tray | Hold **`Shift` + Right-click** on the window's **Minimize (`—`)** button |
| Restore a hidden window | **Left double-click** the window's icon in the system tray |
| Open a hidden window's tray menu (`Restore window` / `Close application window`) | **Right-click** the window's icon in the system tray |
| Open TrayHide's utility menu (`Restore all windows`, `Hidden applications`, `Start with Windows`, `Exit`) | **Right-click** TrayHide's blue tray icon in the system tray |

> **Note:** No keyboard-only shortcuts or alternative mouse buttons (such as middle-click) are currently implemented.

---

## Installation

### Option 1: Download a Versioned Release (Recommended)

1. Open this repository's **Releases** page on GitHub.
2. Download **`TrayHide-vX.Y.Z-win-x64-self-contained.zip`** (recommended for most Windows 11 users; includes the .NET runtime with no separate installation required) or **`TrayHide-vX.Y.Z-win-x64-framework-dependent.zip`** (smaller download if the .NET 8 Desktop Runtime is already installed).
3. Extract `TrayHide.exe` to a permanent local folder (for example, `%LocalAppData%\TrayHide\`).
4. Double-click `TrayHide.exe` to start it. No main window appears; TrayHide adds a blue eye tray icon to the Windows 11 notification area (check the hidden icons chevron `^` if it is not immediately pinned to the taskbar).

### Option 2: Download the Latest Build from GitHub Actions

Every push to GitHub automatically runs the Windows CI workflow and publishes downloadable artifacts (retained for 30 days):

1. Open the repository's **Actions** tab on GitHub and select the **Build and Release TrayHide** workflow.
2. Click the latest successful run (green checkmark).
3. Under **Artifacts**, download:
   - **`TrayHide-win-x64-self-contained`** — standalone Windows x64 `TrayHide.exe` (no .NET runtime installation required).
   - **`TrayHide-win-x64-framework-dependent`** — smaller Windows x64 `TrayHide.exe` (requires .NET 8 Desktop Runtime).
4. Extract the ZIP archive and run `TrayHide.exe`.

### Windows SmartScreen and Security Verification

Because binaries published without a commercial Authenticode code-signing certificate are unrecognized by Microsoft Defender SmartScreen, Windows may display a **Windows protected your PC** warning on first launch.

Do not bypass security warnings blindly:

- Download releases only from the official GitHub Releases page for this repository.
- Inspect the source code in `TrayHide/src/TrayHide/` or build the executable yourself from source using the instructions below.
- If a SHA-256 checksum is published with the release, verify it before running the binary:

```powershell
Get-FileHash .\TrayHide.exe -Algorithm SHA256
```

- Only choose to proceed in SmartScreen after confirming the executable came from a trusted build you verified.

---

## Build from Source

### Requirements

- **Windows 11 x64** (target framework is `net8.0-windows`)
- **.NET 8 SDK**
- **PowerShell** (Windows PowerShell 5.1 or PowerShell 7+)
- **Visual Studio 2022** with the *.NET desktop development* workload (optional)

### Build Using the Release Script

From the repository root, run:

```powershell
cd TrayHide
powershell -ExecutionPolicy Bypass -File .\build-release.ps1
```

#### What `build-release.ps1` Does

`build-release.ps1` runs with `$ErrorActionPreference = "Stop"` and performs the following steps in order:

1. **Restores NuGet dependencies, builds Release, and runs unit tests**: executes `dotnet test tests\TrayHide.Tests\TrayHide.Tests.csproj -c Release` (the .NET CLI restores project and NuGet dependencies automatically before building and running xUnit tests).
2. **Publishes the framework-dependent single-file build**: runs `dotnet publish src\TrayHide\TrayHide.csproj -c Release -r win-x64 --self-contained false -p:PublishSingleFile=true -p:DebugType=none -o dist\framework-dependent`.
3. **Publishes the self-contained standalone single-file build**: runs `dotnet publish src\TrayHide\TrayHide.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:PublishReadyToRun=true -p:IncludeNativeLibrariesForSelfExtract=true -p:EnableCompressionInSingleFile=true -p:DebugType=none -o dist\standalone`.

### Build in Visual Studio 2022 (Optional)

1. Open `TrayHide\TrayHide.sln`.
2. Select **`Release | x64`** and build the solution.
3. To publish the standalone single-file executable via Visual Studio, right-click the **TrayHide** project → **Publish** → select the included **`ReleaseSingleFile`** profile (`src\TrayHide\Properties\PublishProfiles\ReleaseSingleFile.pubxml`), which outputs to:

```text
TrayHide\src\TrayHide\bin\Release\net8.0-windows\win-x64\publish-standalone\
```

---

## Published Builds

Running `.\build-release.ps1` inside `TrayHide\` produces two Windows `x64` Release builds:

| Build Type | Output Directory (relative to `TrayHide\`) | Architecture | .NET 8 Desktop Runtime Required? | Publish Options Used |
| :--- | :--- | :--- | :--- | :--- |
| **Framework-dependent** | `dist\framework-dependent\TrayHide.exe` | Windows x64 (`win-x64`) | **Yes** (requires .NET 8 Desktop Runtime installed on Windows) | `--self-contained false`, `PublishSingleFile=true`, `DebugType=none` |
| **Self-contained standalone** | `dist\standalone\TrayHide.exe` | Windows x64 (`win-x64`) | **No** (bundles the .NET runtime inside the executable) | `--self-contained true`, `PublishSingleFile=true`, `PublishReadyToRun=true`, `IncludeNativeLibrariesForSelfExtract=true`, `EnableCompressionInSingleFile=true`, `DebugType=none` |

Choose the **framework-dependent** build for the smallest executable size when .NET 8 Desktop Runtime is already installed. Choose the **self-contained standalone** build for portable deployment without installing a separate runtime.

---

## Automated Builds and Releases (GitHub Actions)

This repository includes `.github/workflows/build.yml`, which automates building, testing, packaging, and releasing TrayHide on GitHub's `windows-latest` runner.

### How Automatic Builds Work

- **Triggers**: Runs automatically on every `git push` (any branch or tag) and can also be started manually from **Actions → Build and Release TrayHide → Run workflow** (`workflow_dispatch`).
- **Build & test pipeline**: Installs the `.NET 8.0.x` SDK, runs `TrayHide\build-release.ps1` (NuGet restore, Release build, xUnit tests, and both `win-x64` publishes), and verifies that both `TrayHide\dist\standalone\TrayHide.exe` and `TrayHide\dist\framework-dependent\TrayHide.exe` exist and are non-empty.
- **Artifacts**: Uploads two separate artifacts per successful run with a 30-day retention period:
  - `TrayHide-win-x64-self-contained` (from `TrayHide/dist/standalone/`)
  - `TrayHide-win-x64-framework-dependent` (from `TrayHide/dist/framework-dependent/`)
- **Failure safety**: If unit tests, publishing, or executable verification fails, the workflow fails immediately and no release is created.

### Creating a Versioned GitHub Release

Ordinary branch pushes only build and upload Actions artifacts. To publish a GitHub Release automatically, push a version tag starting with `v` (for example, `v1.0.0`):

```powershell
git tag v1.0.0
git push origin v1.0.0
```

When a `v*` tag is pushed and the `build` job succeeds, the `release` job automatically:
- Packages `TrayHide-<tag>-win-x64-self-contained.zip` and `TrayHide-<tag>-win-x64-framework-dependent.zip`.
- Generates `SHA256SUMS.txt` containing SHA-256 checksums for both ZIP files.
- Creates a GitHub Release with auto-generated release notes from commits using the built-in `GITHUB_TOKEN` (tags containing a hyphen such as `v1.0.0-beta.1` are marked as pre-releases).

### Build Status Badge

After pushing this repository to GitHub, add the live build status badge to the top of this README by replacing `<OWNER>/<REPO>` with your GitHub username and repository name:

```markdown
[![Build and Release TrayHide](https://github.com/<OWNER>/<REPO>/actions/workflows/build.yml/badge.svg)](https://github.com/<OWNER>/<REPO>/actions/workflows/build.yml)
```

---

## Project Structure

The Windows utility Visual Studio solution lives under `TrayHide/`:

```text
.
├── .github/
│   └── workflows/
│       └── build.yml                               # GitHub Actions Windows x64 CI/CD & Release workflow
├── README.md                                       # Root repository documentation
└── TrayHide/
    ├── README.md                                   # Solution-level documentation
    ├── TrayHide.sln                                # Visual Studio solution (TrayHide + TrayHide.Tests)
    ├── build-release.ps1                           # Automated test + Release publish script
    ├── src/
    │   └── TrayHide/
    │       ├── TrayHide.csproj                     # .NET 8 WinForms WinExe configuration
    │       ├── app.manifest                        # asInvoker privileges & PerMonitorV2 DPI manifest
    │       ├── Program.cs                          # Single-instance mutex & emergency restore handlers
    │       ├── Assets/
    │       │   └── trayhide-eye.png                # Embedded 256x256 eye logo PNG for system tray icon
    │       ├── Core/
    │       │   ├── MessageSinkWindow.cs            # Hidden NativeWindow for custom & TaskbarCreated messages
    │       │   ├── StartupManager.cs               # Optional HKCU\...\Run registry toggle
    │       │   ├── TrayApplicationContext.cs       # Headless ApplicationContext & utility tray menu
    │       │   ├── WindowFilterPolicy.cs           # Pure shell-surface & eligibility filter rules
    │       │   └── WindowManager.cs                # Hide/restore lifecycle, icons, WinEvent hooks, Explorer recovery
    │       ├── Hooks/
    │       │   └── MouseHookService.cs             # WH_MOUSE_LL Shift + Right-click Minimize detector
    │       ├── Models/
    │       │   └── HiddenWindowEntry.cs            # Disposable per-window state & NotifyIcon wrapper
    │       ├── Native/
    │       │   └── Win32Api.cs                     # Documented user32.dll & kernel32.dll P/Invoke bindings
    │       └── Properties/
    │           └── PublishProfiles/
    │               └── ReleaseSingleFile.pubxml    # Visual Studio self-contained win-x64 publish profile
    └── tests/
        └── TrayHide.Tests/
            ├── TrayHide.Tests.csproj               # xUnit test project targeting net8.0-windows
            └── WindowFilterPolicyTests.cs          # Unit tests for WindowFilterPolicy
```

---

## Testing

Automated tests use **xUnit** (`xunit` 2.9.2) and `Microsoft.NET.Test.Sdk` targeting `net8.0-windows`.

To run the test suite independently on Windows:

```powershell
cd TrayHide
dotnet test tests\TrayHide.Tests\TrayHide.Tests.csproj -c Release
```

### Current Automated Test Scope

Source inspection of `tests/TrayHide.Tests/WindowFilterPolicyTests.cs` confirms **3 test methods covering 10 test cases**:

- `AllowsStandardApplicationWindows` (4 `[InlineData]` cases): verifies eligibility for Spotify (`Chrome_WidgetWin_1`), Notepad (`Notepad`), Calculator (`ApplicationFrameWindow`), and File Explorer (`CabinetWClass`).
- `BlocksWindowsShellSurfaces` (5 `[InlineData]` cases): verifies exclusion of `Shell_TrayWnd`, `Shell_SecondaryTrayWnd`, `Progman`, `WorkerW`, and `NotifyIconOverflowWindow`.
- `BlocksOwnProcessAndInvisibleOrChildWindows` (1 `[Fact]`): verifies exclusion of TrayHide's own process windows and child windows (`WS_CHILD`).

Win32 hooks, `ShowWindow` hiding/restoring, icon extraction, and Explorer restart handling are not covered by automated unit tests and should be verified manually on Windows 11.

---

## Security and Privacy

The following properties are verified directly from the source code:

- **No process injection**: TrayHide never calls `OpenProcess` with memory-write rights, `VirtualAllocEx`, `WriteProcessMemory`, or `CreateRemoteThread`.
- **No DLL injection**: `WH_MOUSE_LL` runs strictly out-of-process inside TrayHide's own message loop; no DLL is loaded into other applications.
- **No keylogging**: `WH_KEYBOARD_LL` is never installed. TrayHide checks `GetAsyncKeyState(VK_SHIFT)` solely at the instant a right mouse button press occurs.
- **No network communication**: Zero `System.Net` namespaces, HTTP clients, sockets, or update endpoints are referenced.
- **No administrator privileges**: `app.manifest` enforces `<requestedExecutionLevel level="asInvoker" uiAccess="false" />`. Startup registration (`StartupManager.cs`) writes only to `HKCU\SOFTWARE\Microsoft\Windows\CurrentVersion\Run` when explicitly enabled by the user.
- **No telemetry**: No analytics, crash uploaders, or logging endpoints exist.
- **Managed safe compilation**: `<AllowUnsafeBlocks>false</AllowUnsafeBlocks>` is enforced in `TrayHide.csproj`.

TrayHide is a security-sensitive utility because it installs a global mouse hook (`WH_MOUSE_LL`). Users are encouraged to inspect the source code directly before running it and to download prebuilt binaries only from official GitHub Releases (or compile directly from source).

---

## Limitations

The following limitations are present in the current implementation:

- **Elevated (Administrator) applications cannot be minimized**: Because TrayHide runs at standard user privilege (`asInvoker`), Windows User Interface Privilege Isolation (UIPI) blocks sending `WM_NCHITTEST`, `WM_GETTITLEBARINFOEX`, `ShowWindow`, and `SetWindowPlacement` to windows running as Administrator.
- **Non-standard custom title bars**: Applications that implement custom client-area caption buttons without returning `HTMINBUTTON` on `WM_NCHITTEST` and without populating `TITLEBARINFOEX` minimize button coordinates may not respond to `Shift + Right-click`.
- **Single fixed shortcut**: Only `Shift + Right-click` on the Minimize button is supported; keyboard-only hotkeys and custom bindings are not implemented.
- **No state persistence across reboots or forced termination**: Tracked hidden windows are stored only in memory. If `TrayHide.exe` is forcefully terminated (for example, via **End task** in Task Manager instead of using **Exit** in the tray menu), its cleanup routine cannot run to restore currently hidden windows.
- **UWP / Store app icons**: Some packaged Windows apps restrict `Process.MainModule` access or do not expose icons via `WM_GETICON` / `GCLP_HICONSM`, causing TrayHide to fall back to the default `SystemIcons.Application` icon.
- **Tray tooltip truncation**: Windows limits `NotifyIcon.Text` to 63 characters; longer window titles are truncated with an ellipsis (`…`).
- **Unsigned binaries**: Release executables built from this repository are not Authenticode-signed by default.

---

## Troubleshooting

### Application does not appear in the system tray
- Click the **Show hidden icons (`^`)** arrow near the Windows 11 clock; Windows 11 places new notification icons in the overflow panel by default. You can drag the TrayHide icon directly onto the taskbar to keep it visible.
- Check whether another instance is already running. TrayHide enforces a single instance per user session (`Local\TrayHide_SingleInstance_Mutex_v1`), so launching it a second time exits immediately.

### Window does not minimize to the tray
- Confirm you are holding **`Shift`** and **right-clicking** directly on the window's **Minimize (`—`)** button (not the title bar background or taskbar button).
- Check whether the target application is running as Administrator. Standard-privilege TrayHide cannot hide elevated windows due to Windows UIPI.
- Windows shell surfaces (Taskbar, Desktop, Start menu, notification overflow), child windows, and owned floating tool windows are intentionally blocked by `WindowFilterPolicy`.
- Some custom-drawn apps (for example, borderless full-screen games or custom-chrome windows that do not answer `WM_NCHITTEST` or `WM_GETTITLEBARINFOEX`) may not expose a detectable minimize button.

### Hidden window cannot be restored
- Right-click TrayHide's blue tray icon and check **Hidden applications**, or click **Restore all windows**.
- If you right-click TrayHide and select **Exit**, TrayHide calls `RestoreAllWindows()` before shutting down.
- If `TrayHide.exe` was killed forcefully via Task Manager while a window was hidden, the hidden application process is still running. In many single-instance apps (such as Spotify), launching the app again from the Start menu brings its existing window back into view; otherwise, restart the process from Task Manager.

### Windows Explorer restarts
- TrayHide listens for the `TaskbarCreated` broadcast message on its hidden `MessageSinkWindow` and automatically re-registers both its own tray icon and every hidden window's tray icon when `explorer.exe` comes back online.
- If a hidden app closed while Explorer was restarting, opening TrayHide's tray menu prunes invalid window handles via `IsWindow`.

### Application is blocked by Windows security
- Unsigned `.NET` executables commonly trigger Microsoft Defender SmartScreen on first run. Verify the download source or compile locally using `.\build-release.ps1` before allowing execution.
- Because `TrayHide.exe` uses `SetWindowsHookEx(WH_MOUSE_LL)`, some third-party antivirus tools may flag it heuristically. Review `src/TrayHide/Hooks/MouseHookService.cs` and build from source if you prefer full local provenance.

### Missing .NET runtime
- If Windows prompts to install the **.NET Desktop Runtime** when launching the framework-dependent build (`dist\framework-dependent\TrayHide.exe`), either install the **.NET 8 Desktop Runtime (x64)** from Microsoft or use the **self-contained standalone** build (`dist\standalone\TrayHide.exe`), which bundles the runtime and requires no separate installation.

---

## License

This repository currently has **no explicit license** (`LICENSE` file is not present). All rights remain with the repository author unless a license is added.

---

## Contributing

Contributions are welcome, especially around compatibility with additional Windows 11 window frames, automated test coverage, and documentation improvements.

1. Fork the repository and create a branch for your change.
2. Keep the utility lightweight, offline-only, and free of administrator elevation, DLL/process injection, or polling loops.
3. Run the unit tests and verify both Release publish targets on Windows 11:

```powershell
cd TrayHide
dotnet test tests\TrayHide.Tests\TrayHide.Tests.csproj -c Release
powershell -ExecutionPolicy Bypass -File .\build-release.ps1
```

4. Open a pull request describing the change and how it was tested on Windows 11.

---

## Disclaimer

TrayHide is an independent open-source Windows utility and is not affiliated with, endorsed by, or sponsored by Microsoft Corporation or Spotify AB. Windows, Windows 11, Visual Studio, and .NET are trademarks of Microsoft Corporation; Spotify is a trademark of Spotify AB.
