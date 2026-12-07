import { useEffect, useRef, useState } from 'react';
import {
  CheckSquare,
  Code2,
  Cpu,
  Download,
  Monitor,
} from 'lucide-react';
import { TrayHideMark } from './components/AppIcons';
import { ArchitectureView } from './components/ArchitectureView';
import { DesktopSimulator } from './components/DesktopSimulator';
import { SolutionExplorer } from './components/SolutionExplorer';
import { TestMatrixView } from './components/TestMatrixView';
import { SOLUTION_FILES } from './data/solutionFiles';
import {
  closeWindow,
  createInitialSimulationState,
  exitUtility,
  focusWindow,
  minimizeToTaskbar,
  minimizeWindowToTray,
  moveWindow,
  relaunchUtility,
  restoreAllWindows,
  restoreWindowFromTray,
  simulateExplorerRestart,
  spawnSecondNotepad,
  tickBackgroundProcesses,
  toggleMaximizeWindow,
  toggleStartWithWindows,
  updateWindowAppState,
  type DesktopSimulationState,
} from './simulation/windowManager';
import { buildZipArchive } from './utils/zipBuilder';

type WorkspaceTab = 'simulator' | 'solution' | 'architecture' | 'testing';

const NAV_ITEMS: { id: WorkspaceTab; label: string; icon: typeof Monitor }[] = [
  { id: 'simulator', label: 'Desktop Simulator', icon: Monitor },
  { id: 'solution', label: 'Solution Explorer', icon: Code2 },
  { id: 'architecture', label: 'Win32 Architecture', icon: Cpu },
  { id: 'testing', label: 'Test Matrix', icon: CheckSquare },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('simulator');
  const [selectedFileId, setSelectedFileId] = useState<string>('win32');
  const [sim, setSim] = useState<DesktopSimulationState>(() =>
    createInitialSimulationState()
  );
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [downloadFeedback, setDownloadFeedback] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  // Advance Spotify background playback timer every second, even when hidden in system tray
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setSim((prev) => tickBackgroundProcesses(prev));
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  // Optional quiet ambient Web Audio preview proving Spotify audio keeps running while hidden
  useEffect(() => {
    const spotify = sim.windows.find((w) => w.appKind === 'spotify');
    const shouldPlaySound = Boolean(audioEnabled && spotify && spotify.spotifyPlaying);

    if (shouldPlaySound) {
      try {
        if (!audioCtxRef.current) {
          const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          const ctx = new Ctx();
          const osc1 = ctx.createOscillator();
          const osc2 = ctx.createOscillator();
          const gain = ctx.createGain();
          osc1.type = 'sine';
          osc2.type = 'triangle';
          osc1.frequency.value = 220;
          osc2.frequency.value = 277.18;
          gain.gain.value = 0.025;
          osc1.connect(gain);
          osc2.connect(gain);
          gain.connect(ctx.destination);
          osc1.start();
          osc2.start();
          audioCtxRef.current = ctx;
          gainRef.current = gain;
        } else if (audioCtxRef.current.state === 'suspended') {
          void audioCtxRef.current.resume();
        }
      } catch {
        // Browser may block Web Audio without gesture
      }
    } else if (audioCtxRef.current && audioCtxRef.current.state === 'running') {
      void audioCtxRef.current.suspend();
    }
  }, [audioEnabled, sim.windows]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
    };
  }, []);

  const handleDownloadZip = async () => {
    const zipEntries = await Promise.all(
      SOLUTION_FILES.map(async (file) => {
        if (file.language === 'image' && file.imageUrl) {
          const response = await fetch(file.imageUrl);
          const buffer = await response.arrayBuffer();
          return { path: file.zipPath, content: new Uint8Array(buffer) };
        }
        return { path: file.zipPath, content: file.content };
      })
    );

    const archiveBytes = buildZipArchive(zipEntries);

    const blob = new Blob([archiveBytes.buffer as ArrayBuffer], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'TrayHide-Win11-NET8-Solution.zip';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setDownloadFeedback(true);
    window.setTimeout(() => setDownloadFeedback(false), 2200);
  };

  const handleOpenSolutionFile = (fileId: string) => {
    setSelectedFileId(fileId);
    setActiveTab('solution');
  };

  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab)!;
  const hiddenCount = sim.trayOrder.length;
  const verifiedCount = Object.values(sim.verification).filter(Boolean).length;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-900">
      {/* Left Workspace Sidebar */}
      <aside className="w-full lg:w-60 lg:sticky lg:top-0 lg:h-screen shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">
        <div className="h-14 px-5 flex items-center gap-2.5 border-b border-slate-200">
          <TrayHideMark className="w-6 h-6 shrink-0" />
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            TrayHide
          </span>
        </div>

        <nav
          aria-label="Workspace sections"
          className="p-3 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-x-visible"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center justify-between gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'simulator' && hiddenCount > 0 && (
                  <span className="font-mono text-[11px] tabular-nums text-blue-700">
                    {hiddenCount}
                  </span>
                )}
                {item.id === 'testing' && (
                  <span className="font-mono text-[11px] tabular-nums text-slate-500">
                    {verifiedCount}/9
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Quiet Solution Metadata Footer */}
        <div className="hidden lg:block mt-auto p-4 border-t border-slate-200 text-xs text-slate-500 space-y-1.5">
          <div className="font-medium text-slate-800">Windows 11 Utility Spec</div>
          <div className="leading-relaxed">
            C# 12 · .NET 8 · WinForms
          </div>
          <div className="font-mono text-[11px] text-slate-500 tabular-nums">
            Target RAM &lt;15 MB · asInvoker
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Contextual Top Header Bar */}
        <header className="h-14 px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-8 shrink-0">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="text-slate-500 whitespace-nowrap">TrayHide</span>
            <span className="text-slate-300" aria-hidden="true">/</span>
            <h1 className="font-semibold text-slate-900 truncate whitespace-nowrap">
              {activeNav.label}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleDownloadZip}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {downloadFeedback ? 'Downloaded .zip' : 'Download .zip Solution'}
              </span>
            </button>
          </div>
        </header>

        {/* Active Workspace Viewport */}
        <main className="flex-1 p-5 lg:p-6 max-w-[1280px] w-full mx-auto">
          {activeTab === 'simulator' && (
            <DesktopSimulator
              sim={sim}
              audioEnabled={audioEnabled}
              onToggleAudio={() => setAudioEnabled((prev) => !prev)}
              onFocusWindow={(hwnd) => setSim((prev) => focusWindow(prev, hwnd))}
              onMoveWindow={(hwnd, x, y) =>
                setSim((prev) => moveWindow(prev, hwnd, x, y))
              }
              onMinimizeTaskbar={(hwnd) =>
                setSim((prev) => minimizeToTaskbar(prev, hwnd))
              }
              onMinimizeTray={(hwnd) =>
                setSim((prev) => minimizeWindowToTray(prev, hwnd))
              }
              onRestoreTray={(hwnd) =>
                setSim((prev) => restoreWindowFromTray(prev, hwnd))
              }
              onRestoreAll={() => setSim((prev) => restoreAllWindows(prev))}
              onToggleMaximize={(hwnd) =>
                setSim((prev) => toggleMaximizeWindow(prev, hwnd))
              }
              onCloseWindow={(hwnd, external) =>
                setSim((prev) => closeWindow(prev, hwnd, external))
              }
              onSpawnNotepad={() => setSim((prev) => spawnSecondNotepad(prev))}
              onExplorerRestart={() =>
                setSim((prev) => simulateExplorerRestart(prev))
              }
              onToggleStartup={() =>
                setSim((prev) => toggleStartWithWindows(prev))
              }
              onExitUtility={() => setSim((prev) => exitUtility(prev))}
              onRelaunchUtility={() => setSim((prev) => relaunchUtility(prev))}
              onResetDesktop={() => setSim(createInitialSimulationState())}
              onUpdateApp={(hwnd, updater) =>
                setSim((prev) => updateWindowAppState(prev, hwnd, updater))
              }
              onOpenSolutionFile={handleOpenSolutionFile}
            />
          )}

          {activeTab === 'solution' && (
            <SolutionExplorer
              selectedFileId={selectedFileId}
              onSelectFile={setSelectedFileId}
              onDownloadZip={handleDownloadZip}
            />
          )}

          {activeTab === 'architecture' && (
            <ArchitectureView onOpenFile={handleOpenSolutionFile} />
          )}

          {activeTab === 'testing' && (
            <TestMatrixView
              verification={sim.verification}
              onGoToSimulator={() => setActiveTab('simulator')}
            />
          )}
        </main>
      </div>
    </div>
  );
}
