import React, { useEffect, useState } from 'react';
import {
  Check,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Undo2,
  XCircle,
} from 'lucide-react';
import {
  SPOTIFY_TRACKS,
  formatDuration,
  type DesktopSimulationState,
  type SimWindow,
} from '../simulation/windowManager';
import { AppGlyph, TrayHideMark } from './AppIcons';
import { SimWindowFrame } from './SimWindowFrame';

const WALLPAPER_URL = '/src/assets/images/win11_bloom_wallpaper_1796640469638.jpg';

interface DesktopSimulatorProps {
  sim: DesktopSimulationState;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  onFocusWindow: (hwnd: string) => void;
  onMoveWindow: (hwnd: string, x: number, y: number) => void;
  onMinimizeTaskbar: (hwnd: string) => void;
  onMinimizeTray: (hwnd: string) => void;
  onRestoreTray: (hwnd: string) => void;
  onRestoreAll: () => void;
  onToggleMaximize: (hwnd: string) => void;
  onCloseWindow: (hwnd: string, external?: boolean) => void;
  onSpawnNotepad: () => void;
  onExplorerRestart: () => void;
  onToggleStartup: () => void;
  onExitUtility: () => void;
  onRelaunchUtility: () => void;
  onResetDesktop: () => void;
  onUpdateApp: (hwnd: string, updater: (w: SimWindow) => SimWindow) => void;
  onOpenSolutionFile: (fileId: string) => void;
}

export function DesktopSimulator({
  sim,
  audioEnabled,
  onToggleAudio,
  onFocusWindow,
  onMoveWindow,
  onMinimizeTaskbar,
  onMinimizeTray,
  onRestoreTray,
  onRestoreAll,
  onToggleMaximize,
  onCloseWindow,
  onSpawnNotepad,
  onExplorerRestart,
  onToggleStartup,
  onExitUtility,
  onRelaunchUtility,
  onResetDesktop,
  onUpdateApp,
  onOpenSolutionFile,
}: DesktopSimulatorProps) {
  const [shiftKeyDown, setShiftKeyDown] = useState(false);
  const [shiftModeLocked, setShiftModeLocked] = useState(false);
  const [utilityMenuOpen, setUtilityMenuOpen] = useState(false);
  const [appTrayMenuHwnd, setAppTrayMenuHwnd] = useState<string | null>(null);
  const [explorerRestarting, setExplorerRestarting] = useState(false);
  const [wallpaperFailed, setWallpaperFailed] = useState(false);

  const shiftArmed = shiftKeyDown || shiftModeLocked;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setShiftKeyDown(true);
      if (e.key === 'Escape') {
        setUtilityMenuOpen(false);
        setAppTrayMenuHwnd(null);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setShiftKeyDown(false);
    };
    const onBlur = () => setShiftKeyDown(false);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const hiddenWindows = sim.trayOrder
    .map((hwnd) => sim.windows.find((w) => w.hwnd === hwnd))
    .filter((w): w is SimWindow => Boolean(w));

  const taskbarWindows = sim.windows.filter((w) => w.state !== 'hidden-tray');

  const triggerExplorerRestart = () => {
    if (!sim.utilityRunning || explorerRestarting) return;
    setUtilityMenuOpen(false);
    setAppTrayMenuHwnd(null);
    setExplorerRestarting(true);
    window.setTimeout(() => {
      onExplorerRestart();
      setExplorerRestarting(false);
    }, 520);
  };

  const handleCloseOneHiddenExternally = () => {
    const firstHidden = hiddenWindows[0];
    if (!firstHidden) return;
    setAppTrayMenuHwnd(null);
    onCloseWindow(firstHidden.hwnd, true);
  };

  const closeMenus = () => {
    setUtilityMenuOpen(false);
    setAppTrayMenuHwnd(null);
  };

  return (
    <div className="space-y-4">
      {/* Focused Simulator Control Strip */}
      <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg px-4 py-2.5">
        <div className="text-xs text-slate-600 min-w-0">
          <kbd className="px-1.5 py-0.5 font-mono text-[11px] bg-slate-100 border border-slate-300 rounded text-slate-800">Shift</kbd>{' '}
          + Right-click Minimize (<span className="font-mono">—</span>) to tray · Double-click tray icon to restore
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShiftModeLocked((prev) => !prev)}
            aria-pressed={shiftModeLocked}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              shiftModeLocked
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            {shiftModeLocked ? 'Shift Mode: Armed' : 'Arm Shift Click'}
          </button>

          <button
            type="button"
            onClick={onSpawnNotepad}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Notepad Window</span>
          </button>

          <button
            type="button"
            onClick={triggerExplorerRestart}
            disabled={!sim.utilityRunning || explorerRestarting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${explorerRestarting ? 'animate-spin' : ''}`} />
            <span>Restart Explorer</span>
          </button>

          <button
            type="button"
            onClick={handleCloseOneHiddenExternally}
            disabled={hiddenWindows.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <XCircle className="w-3.5 h-3.5" />
            <span>Kill Hidden App</span>
          </button>

          <button
            type="button"
            onClick={onResetDesktop}
            aria-label="Reset Windows 11 desktop simulation"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Simulated Windows 11 Desktop Canvas */}
      <div
        data-testid="win11-desktop-canvas"
        onClick={closeMenus}
        className="relative w-full h-[528px] rounded-xl overflow-hidden border border-slate-300 bg-gradient-to-br from-slate-100 via-sky-50 to-blue-100 select-none"
      >
        {!wallpaperFailed && (
          <img
            src={WALLPAPER_URL}
            alt="Windows 11 desktop backdrop"
            referrerPolicy="no-referrer"
            onError={() => setWallpaperFailed(true)}
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          />
        )}

        {/* Relaunch Banner when user chose Exit from TrayHide menu */}
        {!sim.utilityRunning && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 bg-white/95 backdrop-blur-md border border-slate-300 rounded-lg px-4 py-2.5 shadow-md">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="text-xs text-slate-700">
              TrayHide exited and restored all hidden windows cleanly.
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRelaunchUtility();
              }}
              className="px-3 py-1 text-xs font-medium bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              Launch TrayHide.exe
            </button>
          </div>
        )}

        {/* Explorer Restart Overlay Banner */}
        {explorerRestarting && (
          <div className="absolute inset-x-0 bottom-14 z-40 flex justify-center pointer-events-none">
            <div className="bg-slate-900/90 text-white text-xs px-4 py-2 rounded-md font-mono">
              explorer.exe restarting… broadcasting WM_TASKBARCREATED
            </div>
          </div>
        )}

        {/* Open Desktop Windows */}
        <div className="absolute inset-0 bottom-12 overflow-hidden">
          {sim.windows.map((win) => (
            <SimWindowFrame
              key={win.hwnd}
              win={win}
              isFocused={sim.focusedHwnd === win.hwnd}
              shiftArmed={shiftArmed}
              utilityRunning={sim.utilityRunning}
              audioEnabled={audioEnabled}
              onToggleAudio={onToggleAudio}
              onFocus={onFocusWindow}
              onMove={onMoveWindow}
              onMinimizeTaskbar={onMinimizeTaskbar}
              onMinimizeTray={onMinimizeTray}
              onToggleMaximize={onToggleMaximize}
              onClose={(hwnd) => onCloseWindow(hwnd, false)}
              onUpdateApp={onUpdateApp}
              onOpenSolutionFile={onOpenSolutionFile}
            />
          ))}
        </div>

        {/* Hidden App Right-Click Context Menu */}
        {appTrayMenuHwnd && (() => {
          const target = hiddenWindows.find((w) => w.hwnd === appTrayMenuHwnd);
          if (!target) return null;
          return (
            <div
              role="menu"
              aria-label={`Context menu for ${target.title}`}
              onClick={(e) => e.stopPropagation()}
              className="absolute right-28 bottom-14 z-50 w-56 bg-white/95 backdrop-blur-md border border-slate-300 rounded-lg shadow-lg py-1.5 text-xs text-slate-800"
            >
              <div className="px-3 py-1.5 border-b border-slate-100 flex items-center gap-2">
                <AppGlyph kind={target.appKind} className="w-3.5 h-3.5 shrink-0" />
                <span className="font-medium truncate">{target.title}</span>
              </div>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onRestoreTray(target.hwnd);
                  setAppTrayMenuHwnd(null);
                }}
                className="w-full px-3 py-2 text-left font-semibold text-slate-900 hover:bg-blue-50 hover:text-blue-700 transition-colors"
              >
                Restore window
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onCloseWindow(target.hwnd, false);
                  setAppTrayMenuHwnd(null);
                }}
                className="w-full px-3 py-2 text-left text-slate-700 hover:bg-red-50 hover:text-red-700 transition-colors"
              >
                Close application window
              </button>
            </div>
          );
        })()}

        {/* TrayHide Utility Right-Click System Tray Menu */}
        {utilityMenuOpen && sim.utilityRunning && (
          <div
            role="menu"
            aria-label="TrayHide system tray menu"
            data-testid="trayhide-context-menu"
            onClick={(e) => e.stopPropagation()}
            className="absolute right-4 bottom-14 z-50 w-64 bg-white/95 backdrop-blur-md border border-slate-300 rounded-lg shadow-xl py-1.5 text-xs text-slate-800"
          >
            <button
              type="button"
              role="menuitem"
              disabled={hiddenWindows.length === 0}
              onClick={() => {
                onRestoreAll();
                setUtilityMenuOpen(false);
              }}
              className="w-full px-3 py-2 text-left font-medium text-slate-900 hover:bg-blue-50 hover:text-blue-700 disabled:text-slate-400 disabled:hover:bg-transparent transition-colors flex items-center justify-between"
            >
              <span>Restore all windows</span>
              <span className="font-mono tabular-nums text-[11px] text-slate-500">
                {hiddenWindows.length}
              </span>
            </button>

            <div className="my-1 border-t border-slate-200/80" />

            <div className="px-3 py-1 text-[11px] font-medium text-slate-500">
              Hidden applications
            </div>
            {hiddenWindows.length === 0 ? (
              <div className="px-3 py-1.5 text-slate-400 italic">(No hidden windows)</div>
            ) : (
              <div className="max-h-36 overflow-y-auto">
                {hiddenWindows.map((win) => (
                  <button
                    key={win.hwnd}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onRestoreTray(win.hwnd);
                      setUtilityMenuOpen(false);
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-blue-50 hover:text-blue-700 transition-colors flex items-center gap-2"
                  >
                    <AppGlyph kind={win.appKind} className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate flex-1">{win.title}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="my-1 border-t border-slate-200/80" />

            <button
              type="button"
              role="menuitemcheckbox"
              aria-checked={sim.startWithWindows}
              onClick={onToggleStartup}
              className="w-full px-3 py-2 text-left hover:bg-slate-100 transition-colors flex items-center justify-between"
            >
              <span>Start with Windows</span>
              <span className="w-4 h-4 rounded border border-slate-300 flex items-center justify-center bg-white">
                {sim.startWithWindows && <Check className="w-3 h-3 text-blue-600" />}
              </span>
            </button>

            <div className="my-1 border-t border-slate-200/80" />

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setUtilityMenuOpen(false);
                onExitUtility();
              }}
              className="w-full px-3 py-2 text-left text-slate-800 hover:bg-red-50 hover:text-red-700 transition-colors"
            >
              Exit
            </button>
          </div>
        )}

        {/* Windows 11 Taskbar */}
        <div
          data-testid="win11-taskbar"
          onClick={(e) => e.stopPropagation()}
          className={`absolute inset-x-0 bottom-0 h-12 bg-white/85 backdrop-blur-xl border-t border-slate-300/80 px-3 flex items-center justify-between transition-opacity duration-200 ${
            explorerRestarting ? 'opacity-0' : 'opacity-100'
          }`}
        >
          {/* Left: Subtle Windows 11 Build Label */}
          <div className="hidden sm:flex items-center text-[11px] text-slate-500 font-mono">
            Windows 11 Desktop
          </div>

          {/* Center: Taskbar Running Apps (Hidden apps are absent!) */}
          <div
            data-testid="taskbar-app-list"
            className="flex items-center gap-1.5 mx-auto"
          >
            {/* Windows 11 Start Button Icon */}
            <div
              className="w-9 h-9 rounded-md flex items-center justify-center text-blue-600"
              aria-hidden="true"
            >
              <svg viewBox="0 0 20 20" className="w-4 h-4 fill-current">
                <rect x="2" y="2" width="7" height="7" rx="1" />
                <rect x="11" y="2" width="7" height="7" rx="1" />
                <rect x="2" y="11" width="7" height="7" rx="1" />
                <rect x="11" y="11" width="7" height="7" rx="1" />
              </svg>
            </div>

            {taskbarWindows.map((win) => {
              const active = sim.focusedHwnd === win.hwnd && win.state !== 'minimized-taskbar';
              return (
                <button
                  key={win.hwnd}
                  type="button"
                  onClick={() => onFocusWindow(win.hwnd)}
                  title={win.title}
                  aria-label={`Taskbar button for ${win.title}`}
                  data-testid={`taskbar-item-${win.hwnd}`}
                  className={`relative h-9 px-2.5 rounded-md flex items-center gap-2 transition-colors ${
                    active
                      ? 'bg-white shadow-sm border border-slate-200/80 text-slate-900'
                      : 'hover:bg-white/70 text-slate-700'
                  }`}
                >
                  <AppGlyph kind={win.appKind} className="w-4 h-4 shrink-0" />
                  <span className="hidden lg:inline text-xs font-medium max-w-[110px] truncate">
                    {win.appKind === 'spotify'
                      ? 'Spotify'
                      : win.appKind === 'calculator'
                        ? 'Calculator'
                        : win.appKind === 'explorer'
                          ? 'Explorer'
                          : 'Notepad'}
                  </span>
                  <span
                    className={`absolute bottom-0.5 left-1/2 -translate-x-1/2 h-0.5 rounded-full transition-all ${
                      active ? 'w-4 bg-blue-600' : 'w-1.5 bg-slate-400'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Right: Windows 11 System Tray (Notification Area) */}
          <div
            data-testid="system-tray-area"
            className="flex items-center gap-1 pl-2 border-l border-slate-200/90"
          >
            {/* Minimized-to-Tray Application Icons */}
            {hiddenWindows.map((win) => {
              const isSpotifyPlaying = win.appKind === 'spotify' && win.spotifyPlaying;
              const tooltip =
                win.appKind === 'spotify'
                  ? `${win.title} (${win.spotifyPlaying ? 'Playing ' + formatDuration(win.spotifyPositionSec ?? 0) : 'Paused'}) — Double-click to restore`
                  : `${win.title} — Double-click to restore`;

              return (
                <button
                  key={win.hwnd}
                  type="button"
                  onDoubleClick={() => onRestoreTray(win.hwnd)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setUtilityMenuOpen(false);
                    setAppTrayMenuHwnd((prev) => (prev === win.hwnd ? null : win.hwnd));
                  }}
                  title={tooltip}
                  aria-label={`Tray icon for ${win.title} (double-click to restore)`}
                  data-testid={`tray-icon-${win.hwnd}`}
                  className="relative w-8 h-8 rounded-md flex items-center justify-center hover:bg-white/90 border border-transparent hover:border-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <AppGlyph kind={win.appKind} className="w-4 h-4" />
                  {isSpotifyPlaying && (
                    <span
                      className="sr-only"
                      data-testid="spotify-tray-playing-state"
                    >
                      Playing {formatDuration(win.spotifyPositionSec ?? 0)}
                    </span>
                  )}
                </button>
              );
            })}

            {/* TrayHide Utility Own Tray Icon */}
            {sim.utilityRunning && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setAppTrayMenuHwnd(null);
                  setUtilityMenuOpen((prev) => !prev);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setAppTrayMenuHwnd(null);
                  setUtilityMenuOpen(true);
                }}
                title="TrayHide — Right-click for system tray menu"
                aria-label="TrayHide system tray icon"
                data-testid="trayhide-utility-icon"
                className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  utilityMenuOpen
                    ? 'bg-blue-50 border border-blue-200'
                    : 'hover:bg-white/90 border border-transparent hover:border-slate-200'
                }`}
              >
                <TrayHideMark className="w-4 h-4" />
              </button>
            )}

            {/* System Clock */}
            <div className="pl-2 pr-1 text-right leading-tight font-mono tabular-nums text-[11px] text-slate-700">
              <div>10:42 AM</div>
              <div className="text-[10px] text-slate-500">12/07/2026</div>
            </div>
          </div>
        </div>
      </div>

      {/* Live Tracked Windows & Native Win32 Event Trace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Tracked Hidden Windows Table */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Hidden Tray Registry
            </h2>
            <div className="text-xs text-slate-500 font-mono tabular-nums">
              {hiddenWindows.length} hidden · {sim.windows.length} active processes
            </div>
          </div>

          {hiddenWindows.length === 0 ? (
            <div className="px-4 py-7 text-center text-xs text-slate-500">
              <p className="text-slate-700 font-medium mb-1">
                No windows currently hidden to the system tray.
              </p>
              <p>
                Hold <span className="font-mono">Shift</span> and right-click any window&apos;s Minimize button above, or click{' '}
                <span className="font-medium text-slate-700">Arm Shift Click</span>.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 font-medium">
                    <th className="py-2 px-4">Window</th>
                    <th className="py-2 px-3 font-mono">HWND / PID</th>
                    <th className="py-2 px-3">Saved State</th>
                    <th className="py-2 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {hiddenWindows.map((win) => (
                    <tr key={win.hwnd} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2">
                          <AppGlyph kind={win.appKind} className="w-4 h-4 shrink-0" />
                          <div className="min-w-0">
                            <div className="font-medium text-slate-900 truncate max-w-[180px]">
                              {win.title}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                              {win.appKind === 'spotify'
                                ? `Audio active · ${formatDuration(win.spotifyPositionSec ?? 0)} / ${formatDuration(SPOTIFY_TRACKS[win.spotifyTrackIndex ?? 0].durationSec)}`
                                : win.className}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 tabular-nums whitespace-nowrap">
                        <div>{win.hwnd}</div>
                        <div className="text-slate-400">PID {win.pid}</div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 tabular-nums whitespace-nowrap">
                        {win.savedPlacement?.wasMaximized ? 'Maximized' : 'Normal'} ·{' '}
                        ({win.savedPlacement?.x ?? win.x}, {win.savedPlacement?.y ?? win.y})
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onRestoreTray(win.hwnd)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded transition-colors"
                        >
                          <Undo2 className="w-3 h-3" />
                          <span>Restore</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Native Win32 Dispatch Log */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Win32 Message Trace
            </h2>
            <span className="text-xs text-slate-500">Event-driven</span>
          </div>
          <div className="divide-y divide-slate-100 max-h-[210px] overflow-y-auto">
            {sim.apiEvents.map((ev) => (
              <div key={ev.id} className="px-4 py-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-medium text-blue-700 truncate">
                    {ev.apiCall}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                    {ev.timestamp}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                  {ev.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
