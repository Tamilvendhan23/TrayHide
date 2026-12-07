import { ArrowRight } from 'lucide-react';

interface ArchitectureViewProps {
  onOpenFile: (fileId: string) => void;
}

const PIPELINE_STEPS = [
  {
    step: '01. Mouse Hook Detection',
    api: 'SetWindowsHookEx(WH_MOUSE_LL) · GetAsyncKeyState(VK_SHIFT)',
    fileId: 'mouse-hook',
    fileName: 'MouseHookService.cs',
    detail:
      'Intercepts only WM_RBUTTONDOWN and WM_RBUTTONUP. Zero keyboard hooks are installed; Shift state is checked synchronously at click time, returning in microseconds via CallNextHookEx.',
  },
  {
    step: '02. Minimize Button Hit-Test',
    api: 'WindowFromPoint · GetAncestor(GA_ROOT) · SendMessageTimeout(WM_NCHITTEST)',
    fileId: 'win32',
    fileName: 'Win32Api.cs',
    detail:
      'Queries HTMINBUTTON (8) with a 100ms SMTO_ABORTIFHUNG guard so frozen apps never stall input. Includes a documented WM_GETTITLEBARINFOEX fallback for custom frames such as Spotify and UWP Calculator.',
  },
  {
    step: '03. State Snapshot & Hide',
    api: 'GetWindowPlacement · GetWindowLongPtr · ShowWindow(SW_HIDE)',
    fileId: 'window-manager',
    fileName: 'WindowManager.cs',
    detail:
      'Captures exact window coordinates, maximized flag, and extended style before hiding. Process threads remain completely untouched so Spotify audio playback continues uninterrupted.',
  },
  {
    step: '04. Event-Driven Recovery',
    api: 'SetWinEventHook(EVENT_OBJECT_DESTROY) · RegisterWindowMessage("TaskbarCreated")',
    fileId: 'message-sink',
    fileName: 'MessageSinkWindow.cs',
    detail:
      'Uses zero polling loops. Automatically disposes tray icons if a hidden app exits externally, re-registers all NotifyIcons after explorer.exe restarts, and restores every window on utility exit or shutdown.',
  },
];

const SECURITY_INVARIANTS = [
  {
    requirement: 'No administrator privileges',
    enforcement: 'app.manifest declares requestedExecutionLevel="asInvoker" (uiAccess="false").',
    fileId: 'manifest',
  },
  {
    requirement: 'No keyboard logging',
    enforcement: 'WH_KEYBOARD_LL is never registered. Only Shift state is read on right-click.',
    fileId: 'mouse-hook',
  },
  {
    requirement: 'No DLL or process injection',
    enforcement: 'Pure out-of-process user32.dll messaging; AllowUnsafeBlocks is disabled.',
    fileId: 'csproj',
  },
  {
    requirement: 'No network communication or telemetry',
    enforcement: 'Zero System.Net references, zero outbound sockets, zero auto-updaters.',
    fileId: 'program',
  },
  {
    requirement: 'Shell surface protection',
    enforcement: 'WindowFilterPolicy blocks Shell_TrayWnd, Progman, WorkerW, and own process.',
    fileId: 'filter-policy',
  },
  {
    requirement: 'HKCU-only optional startup',
    enforcement: 'Disabled by default; toggles HKCU\\...\\Run without elevation.',
    fileId: 'startup-manager',
  },
];

const BUILD_PROFILES = [
  {
    profile: 'Framework-Dependent Single File',
    command: 'dotnet publish -c Release -r win-x64 --self-contained false -p:PublishSingleFile=true',
    binarySize: '~150 KB',
    idleRam: '9–13 MB',
    dependencies: '.NET 8 Desktop Runtime (installed on Windows 11)',
  },
  {
    profile: 'Self-Contained Standalone Executable',
    command: 'dotnet publish -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:EnableCompressionInSingleFile=true',
    binarySize: '~68 MB (compressed)',
    idleRam: '12–16 MB',
    dependencies: 'None (zero external runtime dependencies)',
  },
];

export function ArchitectureView({ onOpenFile }: ArchitectureViewProps) {
  return (
    <div className="space-y-8">
      {/* Event-Driven Win32 Pipeline */}
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Native Win32 Event Pipeline
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Purely event-driven architecture with zero background timers or polling threads.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PIPELINE_STEPS.map((item) => (
            <div
              key={item.step}
              className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-3"
            >
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{item.step}</h3>
                <p className="text-xs font-mono text-blue-700 mt-1 break-words">
                  {item.api}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed mt-2.5">
                  {item.detail}
                </p>
              </div>
              <div className="pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => onOpenFile(item.fileId)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 transition-colors"
                >
                  <span>Inspect {item.fileName}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Security & Privilege Matrix */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Security &amp; Least-Privilege Guarantees
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Every security constraint mapped directly to its enforcing source file.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 font-medium">
                <th className="py-2.5 px-5">Constraint</th>
                <th className="py-2.5 px-5">Implementation Enforcement</th>
                <th className="py-2.5 px-5 text-right">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {SECURITY_INVARIANTS.map((row) => (
                <tr key={row.requirement} className="hover:bg-slate-50/70">
                  <td className="py-3 px-5 font-medium text-slate-900 whitespace-nowrap">
                    {row.requirement}
                  </td>
                  <td className="py-3 px-5 text-slate-600">{row.enforcement}</td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onOpenFile(row.fileId)}
                      className="font-mono text-blue-700 hover:underline"
                    >
                      View file
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Release Publishing & Memory Budget */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Release Publishing Profiles &amp; Memory Footprint
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Configured with workstation non-concurrent GC and invariant globalization to stay below 15 MB idle working set.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 font-medium">
                <th className="py-2.5 px-5">Profile</th>
                <th className="py-2.5 px-4">Binary Size</th>
                <th className="py-2.5 px-4">Idle RAM</th>
                <th className="py-2.5 px-5">Runtime Dependencies</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {BUILD_PROFILES.map((bp) => (
                <tr key={bp.profile} className="hover:bg-slate-50/70">
                  <td className="py-3 px-5">
                    <div className="font-medium text-slate-900">{bp.profile}</div>
                    <div className="font-mono text-[11px] text-slate-500 mt-1 break-all">
                      {bp.command}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {bp.binarySize}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-900 font-medium whitespace-nowrap">
                    {bp.idleRam}
                  </td>
                  <td className="py-3 px-5 text-slate-600">{bp.dependencies}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
