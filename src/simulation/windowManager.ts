export type SimAppKind = 'spotify' | 'notepad' | 'calculator' | 'explorer';

export type WindowVisualState =
  | 'normal'
  | 'maximized'
  | 'minimized-taskbar'
  | 'hidden-tray';

export interface SavedWindowPlacement {
  x: number;
  y: number;
  width: number;
  height: number;
  wasMaximized: boolean;
}

export interface SimWindow {
  hwnd: string;
  pid: number;
  appKind: SimAppKind;
  processName: string;
  className: string;
  title: string;
  state: WindowVisualState;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  savedPlacement: SavedWindowPlacement | null;
  // App-specific live state proving process stays alive & un-suspended
  spotifyPlaying?: boolean;
  spotifyTrackIndex?: number;
  spotifyPositionSec?: number;
  notepadText?: string;
  calcDisplay?: string;
  calcAccumulator?: number | null;
  calcOperator?: string | null;
  calcWaitingOperand?: boolean;
  explorerFolder?: string;
}

export interface ApiEventRecord {
  id: number;
  timestamp: string;
  apiCall: string;
  detail: string;
}

export interface VerificationMatrixState {
  spotifyHiddenWithPlayback: boolean;
  spotifyRestored: boolean;
  notepadHiddenRestored: boolean;
  calculatorHiddenRestored: boolean;
  explorerHiddenRestored: boolean;
  multiWindowHandled: boolean;
  explorerRestartRecovered: boolean;
  externalCloseCleaned: boolean;
  restoreAllVerified: boolean;
}

export interface DesktopSimulationState {
  windows: SimWindow[];
  trayOrder: string[];
  focusedHwnd: string | null;
  utilityRunning: boolean;
  startWithWindows: boolean;
  explorerRestartCount: number;
  nextZIndex: number;
  nextNotepadCounter: number;
  nextEventId: number;
  apiEvents: ApiEventRecord[];
  verification: VerificationMatrixState;
  spotifyTickedWhileHidden: boolean;
  everHidMultipleSameApp: boolean;
}

export const SPOTIFY_TRACKS = [
  { title: 'Midnight Glass', artist: 'Klangwerk Collective', durationSec: 234 },
  { title: 'Still Water FM', artist: 'Northbound Trio', durationSec: 198 },
  { title: 'Soft Architecture', artist: 'Sora & Vance', durationSec: 262 },
] as const;

export function formatDuration(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function appendEvent(
  state: DesktopSimulationState,
  apiCall: string,
  detail: string
): Pick<DesktopSimulationState, 'apiEvents' | 'nextEventId'> {
  const entry: ApiEventRecord = {
    id: state.nextEventId,
    timestamp: new Date().toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    apiCall,
    detail,
  };
  return {
    nextEventId: state.nextEventId + 1,
    apiEvents: [entry, ...state.apiEvents].slice(0, 14),
  };
}

export function createInitialSimulationState(): DesktopSimulationState {
  const initialWindows: SimWindow[] = [
    {
      hwnd: '0x001A0B2C',
      pid: 6184,
      appKind: 'spotify',
      processName: 'Spotify.exe',
      className: 'Chrome_WidgetWin_1',
      title: 'Spotify — Midnight Glass',
      state: 'normal',
      x: 24,
      y: 20,
      width: 386,
      height: 236,
      zIndex: 4,
      savedPlacement: null,
      spotifyPlaying: true,
      spotifyTrackIndex: 0,
      spotifyPositionSec: 74,
    },
    {
      hwnd: '0x002F1084',
      pid: 8912,
      appKind: 'notepad',
      processName: 'Notepad.exe',
      className: 'Notepad',
      title: 'release-notes.txt — Notepad',
      state: 'normal',
      x: 432,
      y: 20,
      width: 344,
      height: 214,
      zIndex: 3,
      savedPlacement: null,
      notepadText:
        'TrayHide v1.0 Release Checklist\n- Hold Shift + Right-click Minimize\n- Verify Spotify audio keeps playing\n- Double-click tray icon to restore',
    },
    {
      hwnd: '0x003B4410',
      pid: 7420,
      appKind: 'calculator',
      processName: 'CalculatorApp.exe',
      className: 'ApplicationFrameWindow',
      title: 'Calculator',
      state: 'normal',
      x: 798,
      y: 20,
      width: 242,
      height: 274,
      zIndex: 2,
      savedPlacement: null,
      calcDisplay: '1024',
      calcAccumulator: null,
      calcOperator: null,
      calcWaitingOperand: false,
    },
    {
      hwnd: '0x004C91A8',
      pid: 5108,
      appKind: 'explorer',
      processName: 'explorer.exe',
      className: 'CabinetWClass',
      title: 'TrayHide — File Explorer',
      state: 'normal',
      x: 96,
      y: 266,
      width: 472,
      height: 196,
      zIndex: 1,
      savedPlacement: null,
      explorerFolder: 'C:\\Projects\\TrayHide',
    },
  ];

  return {
    windows: initialWindows,
    trayOrder: [],
    focusedHwnd: '0x001A0B2C',
    utilityRunning: true,
    startWithWindows: false, // Disabled by default per spec
    explorerRestartCount: 0,
    nextZIndex: 5,
    nextNotepadCounter: 2,
    nextEventId: 2,
    apiEvents: [
      {
        id: 1,
        timestamp: '00:00:00',
        apiCall: 'SetWindowsHookEx(WH_MOUSE_LL)',
        detail: 'TrayHide ready silently in tray (asInvoker, 0 polling loops).',
      },
    ],
    verification: {
      spotifyHiddenWithPlayback: false,
      spotifyRestored: false,
      notepadHiddenRestored: false,
      calculatorHiddenRestored: false,
      explorerHiddenRestored: false,
      multiWindowHandled: false,
      explorerRestartRecovered: false,
      externalCloseCleaned: false,
      restoreAllVerified: false,
    },
    spotifyTickedWhileHidden: false,
    everHidMultipleSameApp: false,
  };
}

export function minimizeWindowToTray(
  state: DesktopSimulationState,
  hwnd: string
): DesktopSimulationState {
  if (!state.utilityRunning) {
    return state;
  }

  const target = state.windows.find((w) => w.hwnd === hwnd);
  if (!target || target.state === 'hidden-tray') {
    // Prevent duplicate tray icons
    return state;
  }

  const savedPlacement: SavedWindowPlacement = {
    x: target.x,
    y: target.y,
    width: target.width,
    height: target.height,
    wasMaximized: target.state === 'maximized',
  };

  const nextWindows = state.windows.map((w) =>
    w.hwnd === hwnd
      ? {
          ...w,
          state: 'hidden-tray' as const,
          savedPlacement,
        }
      : w
  );

  const nextTrayOrder = state.trayOrder.includes(hwnd)
    ? state.trayOrder
    : [...state.trayOrder, hwnd];

  // Check if 2+ windows of the same appKind are hidden simultaneously
  const hiddenSameAppCount = nextWindows.filter(
    (w) => w.state === 'hidden-tray' && w.appKind === target.appKind
  ).length;
  const everHidMultipleSameApp =
    state.everHidMultipleSameApp || hiddenSameAppCount >= 2;

  const remainingVisible = nextWindows
    .filter((w) => w.state === 'normal' || w.state === 'maximized')
    .sort((a, b) => b.zIndex - a.zIndex);

  const nextFocused = remainingVisible.length > 0 ? remainingVisible[0].hwnd : null;

  const ev = appendEvent(
    state,
    'ShowWindow(SW_HIDE)',
    `${target.processName} (${hwnd}) hidden to tray; placement (${savedPlacement.x},${savedPlacement.y}) saved.`
  );

  return {
    ...state,
    ...ev,
    windows: nextWindows,
    trayOrder: nextTrayOrder,
    focusedHwnd: nextFocused,
    everHidMultipleSameApp,
  };
}

export function restoreWindowFromTray(
  state: DesktopSimulationState,
  hwnd: string
): DesktopSimulationState {
  const target = state.windows.find((w) => w.hwnd === hwnd);
  if (!target || target.state !== 'hidden-tray') {
    return state;
  }

  const placement = target.savedPlacement;
  const restoredState: WindowVisualState = placement?.wasMaximized ? 'maximized' : 'normal';
  const nextZ = state.nextZIndex;

  const nextWindows = state.windows.map((w) =>
    w.hwnd === hwnd
      ? {
          ...w,
          state: restoredState,
          x: placement ? placement.x : w.x,
          y: placement ? placement.y : w.y,
          width: placement ? placement.width : w.width,
          height: placement ? placement.height : w.height,
          zIndex: nextZ,
          savedPlacement: null,
        }
      : w
  );

  const nextTrayOrder = state.trayOrder.filter((id) => id !== hwnd);
  const nextVerification = { ...state.verification };

  if (target.appKind === 'spotify') {
    nextVerification.spotifyRestored = true;
    if (state.spotifyTickedWhileHidden) {
      nextVerification.spotifyHiddenWithPlayback = true;
    }
  } else if (target.appKind === 'notepad') {
    nextVerification.notepadHiddenRestored = true;
  } else if (target.appKind === 'calculator') {
    nextVerification.calculatorHiddenRestored = true;
  } else if (target.appKind === 'explorer') {
    nextVerification.explorerHiddenRestored = true;
  }

  if (state.everHidMultipleSameApp) {
    nextVerification.multiWindowHandled = true;
  }

  const ev = appendEvent(
    state,
    'SetWindowPlacement + ShowWindow',
    `Restored ${target.title} (${hwnd}) as ${restoredState} at (${placement?.x ?? target.x},${placement?.y ?? target.y}).`
  );

  return {
    ...state,
    ...ev,
    windows: nextWindows,
    trayOrder: nextTrayOrder,
    focusedHwnd: hwnd,
    nextZIndex: nextZ + 1,
    verification: nextVerification,
  };
}

export function restoreAllWindows(state: DesktopSimulationState): DesktopSimulationState {
  if (state.trayOrder.length === 0) {
    return state;
  }

  let current = state;
  const handles = [...state.trayOrder];
  for (const hwnd of handles) {
    current = restoreWindowFromTray(current, hwnd);
  }

  const ev = appendEvent(
    current,
    'RestoreAllWindows()',
    `Restored ${handles.length} hidden window(s) and disposed tray icons.`
  );

  return {
    ...current,
    ...ev,
    verification: {
      ...current.verification,
      restoreAllVerified: true,
    },
  };
}

export function focusWindow(
  state: DesktopSimulationState,
  hwnd: string
): DesktopSimulationState {
  const target = state.windows.find((w) => w.hwnd === hwnd);
  if (!target || target.state === 'hidden-tray') {
    return state;
  }

  const restoredFromTaskbar = target.state === 'minimized-taskbar';
  const nextState: WindowVisualState = restoredFromTaskbar
    ? target.savedPlacement?.wasMaximized
      ? 'maximized'
      : 'normal'
    : target.state;

  return {
    ...state,
    focusedHwnd: hwnd,
    nextZIndex: state.nextZIndex + 1,
    windows: state.windows.map((w) =>
      w.hwnd === hwnd
        ? { ...w, state: nextState, zIndex: state.nextZIndex }
        : w
    ),
  };
}

export function minimizeToTaskbar(
  state: DesktopSimulationState,
  hwnd: string
): DesktopSimulationState {
  const target = state.windows.find((w) => w.hwnd === hwnd);
  if (!target || target.state === 'hidden-tray') {
    return state;
  }

  const nextWindows = state.windows.map((w) =>
    w.hwnd === hwnd
      ? {
          ...w,
          state: 'minimized-taskbar' as const,
          savedPlacement: {
            x: w.x,
            y: w.y,
            width: w.width,
            height: w.height,
            wasMaximized: w.state === 'maximized',
          },
        }
      : w
  );

  const visible = nextWindows
    .filter((w) => w.state === 'normal' || w.state === 'maximized')
    .sort((a, b) => b.zIndex - a.zIndex);

  return {
    ...state,
    windows: nextWindows,
    focusedHwnd: visible[0]?.hwnd ?? null,
  };
}

export function toggleMaximizeWindow(
  state: DesktopSimulationState,
  hwnd: string
): DesktopSimulationState {
  return {
    ...state,
    focusedHwnd: hwnd,
    nextZIndex: state.nextZIndex + 1,
    windows: state.windows.map((w) =>
      w.hwnd === hwnd
        ? {
            ...w,
            state: w.state === 'maximized' ? 'normal' : 'maximized',
            zIndex: state.nextZIndex,
          }
        : w
    ),
  };
}

export function moveWindow(
  state: DesktopSimulationState,
  hwnd: string,
  x: number,
  y: number
): DesktopSimulationState {
  return {
    ...state,
    windows: state.windows.map((w) =>
      w.hwnd === hwnd ? { ...w, x: Math.round(x), y: Math.round(y) } : w
    ),
  };
}

export function spawnSecondNotepad(
  state: DesktopSimulationState
): DesktopSimulationState {
  const count = state.nextNotepadCounter;
  const hwnd = `0x005E${(2100 + count * 17).toString(16).toUpperCase()}`;
  const pid = 9100 + count * 13;
  const offset = ((count - 2) % 4) * 26;

  const newWin: SimWindow = {
    hwnd,
    pid,
    appKind: 'notepad',
    processName: 'Notepad.exe',
    className: 'Notepad',
    title: `scratch-${count}.txt — Notepad`,
    state: 'normal',
    x: 478 + offset,
    y: 78 + offset,
    width: 336,
    height: 224,
    zIndex: state.nextZIndex,
    savedPlacement: null,
    notepadText: `Secondary Notepad window #${count}\nDemonstrates independent HWND tray icons without duplicates.`,
  };

  const ev = appendEvent(
    state,
    'CreateWindowEx(Notepad)',
    `Spawned ${newWin.title} (${hwnd}, PID ${pid}).`
  );

  return {
    ...state,
    ...ev,
    windows: [...state.windows, newWin],
    focusedHwnd: hwnd,
    nextZIndex: state.nextZIndex + 1,
    nextNotepadCounter: count + 1,
  };
}

export function closeWindow(
  state: DesktopSimulationState,
  hwnd: string,
  isExternalTermination = false
): DesktopSimulationState {
  const target = state.windows.find((w) => w.hwnd === hwnd);
  if (!target) {
    return state;
  }

  const wasHidden = target.state === 'hidden-tray';
  const nextWindows = state.windows.filter((w) => w.hwnd !== hwnd);
  const nextTrayOrder = state.trayOrder.filter((id) => id !== hwnd);

  const visible = nextWindows
    .filter((w) => w.state === 'normal' || w.state === 'maximized')
    .sort((a, b) => b.zIndex - a.zIndex);

  const ev = appendEvent(
    state,
    wasHidden ? 'EVENT_OBJECT_DESTROY' : 'WM_CLOSE',
    wasHidden
      ? `Hidden window ${target.title} (${hwnd}) closed${isExternalTermination ? ' externally' : ''}; tray icon auto-disposed.`
      : `Closed ${target.title} (${hwnd}).`
  );

  return {
    ...state,
    ...ev,
    windows: nextWindows,
    trayOrder: nextTrayOrder,
    focusedHwnd: state.focusedHwnd === hwnd ? (visible[0]?.hwnd ?? null) : state.focusedHwnd,
    verification: {
      ...state.verification,
      externalCloseCleaned:
        state.verification.externalCloseCleaned || (wasHidden && isExternalTermination),
    },
  };
}

export function simulateExplorerRestart(
  state: DesktopSimulationState
): DesktopSimulationState {
  if (!state.utilityRunning) {
    return state;
  }

  const recoveredCount = state.trayOrder.length;
  const ev = appendEvent(
    state,
    'WM_TASKBARCREATED',
    `Explorer restarted; re-registered TrayHide + ${recoveredCount} hidden app tray icon(s).`
  );

  return {
    ...state,
    ...ev,
    explorerRestartCount: state.explorerRestartCount + 1,
    verification: {
      ...state.verification,
      explorerRestartRecovered:
        state.verification.explorerRestartRecovered || recoveredCount > 0,
    },
  };
}

export function exitUtility(state: DesktopSimulationState): DesktopSimulationState {
  const restored = restoreAllWindows(state);
  const ev = appendEvent(
    restored,
    'ExitThreadCore()',
    'Unhooked WH_MOUSE_LL, restored all hidden windows, and exited cleanly.'
  );

  return {
    ...restored,
    ...ev,
    utilityRunning: false,
  };
}

export function relaunchUtility(state: DesktopSimulationState): DesktopSimulationState {
  if (state.utilityRunning) {
    return state;
  }

  const ev = appendEvent(
    state,
    'SetWindowsHookEx(WH_MOUSE_LL)',
    'TrayHide relaunched silently in system tray.'
  );

  return {
    ...state,
    ...ev,
    utilityRunning: true,
  };
}

export function toggleStartWithWindows(
  state: DesktopSimulationState
): DesktopSimulationState {
  const nextValue = !state.startWithWindows;
  const ev = appendEvent(
    state,
    'Registry.CurrentUser(Run)',
    nextValue
      ? 'Enabled HKCU\\...\\Run\\TrayHide (no admin required).'
      : 'Removed HKCU\\...\\Run\\TrayHide entry.'
  );

  return {
    ...state,
    ...ev,
    startWithWindows: nextValue,
  };
}

export function tickBackgroundProcesses(
  state: DesktopSimulationState
): DesktopSimulationState {
  let spotifyTickedWhileHidden = state.spotifyTickedWhileHidden;
  let spotifyChanged = false;

  const nextWindows = state.windows.map((w) => {
    if (w.appKind !== 'spotify' || !w.spotifyPlaying) {
      return w;
    }

    spotifyChanged = true;
    const trackIdx = w.spotifyTrackIndex ?? 0;
    const track = SPOTIFY_TRACKS[trackIdx];
    const nextSec = ((w.spotifyPositionSec ?? 0) + 1) % track.durationSec;

    if (w.state === 'hidden-tray') {
      spotifyTickedWhileHidden = true;
    }

    return {
      ...w,
      spotifyPositionSec: nextSec,
    };
  });

  if (!spotifyChanged) {
    return state;
  }

  return {
    ...state,
    windows: nextWindows,
    spotifyTickedWhileHidden,
    verification: {
      ...state.verification,
      spotifyHiddenWithPlayback:
        state.verification.spotifyHiddenWithPlayback || spotifyTickedWhileHidden,
    },
  };
}

export function updateWindowAppState(
  state: DesktopSimulationState,
  hwnd: string,
  updater: (win: SimWindow) => SimWindow
): DesktopSimulationState {
  return {
    ...state,
    windows: state.windows.map((w) => (w.hwnd === hwnd ? updater(w) : w)),
  };
}
