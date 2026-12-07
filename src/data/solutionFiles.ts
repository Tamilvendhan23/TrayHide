import slnRaw from '../../TrayHide/TrayHide.sln?raw';
import csprojRaw from '../../TrayHide/src/TrayHide/TrayHide.csproj?raw';
import manifestRaw from '../../TrayHide/src/TrayHide/app.manifest?raw';
import pubxmlRaw from '../../TrayHide/src/TrayHide/Properties/PublishProfiles/ReleaseSingleFile.pubxml?raw';
import programRaw from '../../TrayHide/src/TrayHide/Program.cs?raw';
import win32ApiRaw from '../../TrayHide/src/TrayHide/Native/Win32Api.cs?raw';
import hiddenEntryRaw from '../../TrayHide/src/TrayHide/Models/HiddenWindowEntry.cs?raw';
import filterPolicyRaw from '../../TrayHide/src/TrayHide/Core/WindowFilterPolicy.cs?raw';
import mouseHookRaw from '../../TrayHide/src/TrayHide/Hooks/MouseHookService.cs?raw';
import messageSinkRaw from '../../TrayHide/src/TrayHide/Core/MessageSinkWindow.cs?raw';
import startupManagerRaw from '../../TrayHide/src/TrayHide/Core/StartupManager.cs?raw';
import windowManagerRaw from '../../TrayHide/src/TrayHide/Core/WindowManager.cs?raw';
import trayContextRaw from '../../TrayHide/src/TrayHide/Core/TrayApplicationContext.cs?raw';
import testCsprojRaw from '../../TrayHide/tests/TrayHide.Tests/TrayHide.Tests.csproj?raw';
import testPolicyRaw from '../../TrayHide/tests/TrayHide.Tests/WindowFilterPolicyTests.cs?raw';
import buildScriptRaw from '../../TrayHide/build-release.ps1?raw';
import readmeRaw from '../../TrayHide/README.md?raw';

export interface SolutionFileEntry {
  id: string;
  path: string;
  zipPath: string;
  folder: string;
  name: string;
  language: 'csharp' | 'xml' | 'markdown' | 'powershell' | 'solution' | 'image';
  summary: string;
  content: string;
  imageUrl?: string;
}

export const SOLUTION_FILES: SolutionFileEntry[] = [
  {
    id: 'readme',
    path: 'README.md',
    zipPath: 'TrayHide/README.md',
    folder: 'Root',
    name: 'README.md',
    language: 'markdown',
    summary: 'Build, self-contained publishing, security model, and Windows 11 test guide.',
    content: readmeRaw,
  },
  {
    id: 'sln',
    path: 'TrayHide.sln',
    zipPath: 'TrayHide/TrayHide.sln',
    folder: 'Root',
    name: 'TrayHide.sln',
    language: 'solution',
    summary: 'Visual Studio 2022 solution linking TrayHide and TrayHide.Tests.',
    content: slnRaw,
  },
  {
    id: 'build-ps1',
    path: 'build-release.ps1',
    zipPath: 'TrayHide/build-release.ps1',
    folder: 'Root',
    name: 'build-release.ps1',
    language: 'powershell',
    summary: 'PowerShell script producing standalone & minimal framework-dependent Release builds.',
    content: buildScriptRaw,
  },
  {
    id: 'program',
    path: 'src/TrayHide/Program.cs',
    zipPath: 'TrayHide/src/TrayHide/Program.cs',
    folder: 'src/TrayHide',
    name: 'Program.cs',
    language: 'csharp',
    summary: 'Single-instance Mutex entry point with crash-safe emergency window restore.',
    content: programRaw,
  },
  {
    id: 'csproj',
    path: 'src/TrayHide/TrayHide.csproj',
    zipPath: 'TrayHide/src/TrayHide/TrayHide.csproj',
    folder: 'src/TrayHide',
    name: 'TrayHide.csproj',
    language: 'xml',
    summary: '.NET 8 WinForms WinExe configured for <15 MB idle RAM and PerMonitorV2 DPI.',
    content: csprojRaw,
  },
  {
    id: 'manifest',
    path: 'src/TrayHide/app.manifest',
    zipPath: 'TrayHide/src/TrayHide/app.manifest',
    folder: 'src/TrayHide',
    name: 'app.manifest',
    language: 'xml',
    summary: 'Enforces standard asInvoker user privileges (no UAC/admin) and Windows 11 DPI.',
    content: manifestRaw,
  },
  {
    id: 'win32',
    path: 'src/TrayHide/Native/Win32Api.cs',
    zipPath: 'TrayHide/src/TrayHide/Native/Win32Api.cs',
    folder: 'src/TrayHide/Native',
    name: 'Win32Api.cs',
    language: 'csharp',
    summary: 'Documented P/Invoke bindings: ShowWindow, SetWindowLongPtr, EnumWindows, WM_NCHITTEST, SetWinEventHook.',
    content: win32ApiRaw,
  },
  {
    id: 'mouse-hook',
    path: 'src/TrayHide/Hooks/MouseHookService.cs',
    zipPath: 'TrayHide/src/TrayHide/Hooks/MouseHookService.cs',
    folder: 'src/TrayHide/Hooks',
    name: 'MouseHookService.cs',
    language: 'csharp',
    summary: 'WH_MOUSE_LL Shift + Right-click Minimize detector with zero keyboard logging and async PostMessage.',
    content: mouseHookRaw,
  },
  {
    id: 'window-manager',
    path: 'src/TrayHide/Core/WindowManager.cs',
    zipPath: 'TrayHide/src/TrayHide/Core/WindowManager.cs',
    folder: 'src/TrayHide/Core',
    name: 'WindowManager.cs',
    language: 'csharp',
    summary: 'Hides/restores windows preserving placement & playback, manages tray icons & WinEvent cleanup.',
    content: windowManagerRaw,
  },
  {
    id: 'tray-context',
    path: 'src/TrayHide/Core/TrayApplicationContext.cs',
    zipPath: 'TrayHide/src/TrayHide/Core/TrayApplicationContext.cs',
    folder: 'src/TrayHide/Core',
    name: 'TrayApplicationContext.cs',
    language: 'csharp',
    summary: 'Headless ApplicationContext hosting the utility tray icon, menu, and Explorer restart handler.',
    content: trayContextRaw,
  },
  {
    id: 'message-sink',
    path: 'src/TrayHide/Core/MessageSinkWindow.cs',
    zipPath: 'TrayHide/src/TrayHide/Core/MessageSinkWindow.cs',
    folder: 'src/TrayHide/Core',
    name: 'MessageSinkWindow.cs',
    language: 'csharp',
    summary: 'Hidden NativeWindow listening for WM_TRAYHIDE_MINIMIZE, TaskbarCreated, and WM_ENDSESSION.',
    content: messageSinkRaw,
  },
  {
    id: 'filter-policy',
    path: 'src/TrayHide/Core/WindowFilterPolicy.cs',
    zipPath: 'TrayHide/src/TrayHide/Core/WindowFilterPolicy.cs',
    folder: 'src/TrayHide/Core',
    name: 'WindowFilterPolicy.cs',
    language: 'csharp',
    summary: 'Pure policy blocking shell surfaces (Taskbar, Desktop) and TrayHide from accidental hiding.',
    content: filterPolicyRaw,
  },
  {
    id: 'startup-manager',
    path: 'src/TrayHide/Core/StartupManager.cs',
    zipPath: 'TrayHide/src/TrayHide/Core/StartupManager.cs',
    folder: 'src/TrayHide/Core',
    name: 'StartupManager.cs',
    language: 'csharp',
    summary: 'Optional HKCU Run registry startup toggle (disabled by default, no elevation required).',
    content: startupManagerRaw,
  },
  {
    id: 'hidden-entry',
    path: 'src/TrayHide/Models/HiddenWindowEntry.cs',
    zipPath: 'TrayHide/src/TrayHide/Models/HiddenWindowEntry.cs',
    folder: 'src/TrayHide/Models',
    name: 'HiddenWindowEntry.cs',
    language: 'csharp',
    summary: 'Disposable model holding HWND, saved WINDOWPLACEMENT, cloned Icon, and NotifyIcon.',
    content: hiddenEntryRaw,
  },
  {
    id: 'eye-icon',
    path: 'src/TrayHide/Assets/trayhide-eye.png',
    zipPath: 'TrayHide/src/TrayHide/Assets/trayhide-eye.png',
    folder: 'src/TrayHide/Assets',
    name: 'trayhide-eye.png',
    language: 'image',
    summary: '256x256 transparent RGBA eye logo PNG embedded into TrayHide.exe for the system tray icon.',
    content: '',
    imageUrl: '/src/assets/images/trayhide-eye.png',
  },
  {
    id: 'pubxml',
    path: 'src/TrayHide/Properties/PublishProfiles/ReleaseSingleFile.pubxml',
    zipPath: 'TrayHide/src/TrayHide/Properties/PublishProfiles/ReleaseSingleFile.pubxml',
    folder: 'src/TrayHide/Properties',
    name: 'ReleaseSingleFile.pubxml',
    language: 'xml',
    summary: 'Visual Studio Publish Profile for standalone self-contained single-file win-x64 .exe.',
    content: pubxmlRaw,
  },
  {
    id: 'test-csproj',
    path: 'tests/TrayHide.Tests/TrayHide.Tests.csproj',
    zipPath: 'TrayHide/tests/TrayHide.Tests/TrayHide.Tests.csproj',
    folder: 'tests/TrayHide.Tests',
    name: 'TrayHide.Tests.csproj',
    language: 'xml',
    summary: 'xUnit test project targeting net8.0-windows.',
    content: testCsprojRaw,
  },
  {
    id: 'test-policy',
    path: 'tests/TrayHide.Tests/WindowFilterPolicyTests.cs',
    zipPath: 'TrayHide/tests/TrayHide.Tests/WindowFilterPolicyTests.cs',
    folder: 'tests/TrayHide.Tests',
    name: 'WindowFilterPolicyTests.cs',
    language: 'csharp',
    summary: 'Unit tests verifying Spotify, Notepad, Calculator, Explorer acceptance and shell blocking.',
    content: testPolicyRaw,
  },
];
