import React, { useRef } from 'react';
import {
  FileCode2,
  Folder,
  Maximize2,
  Minimize2,
  Minus,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  SPOTIFY_TRACKS,
  formatDuration,
  type SimWindow,
} from '../simulation/windowManager';
import { AppGlyph } from './AppIcons';

interface SimWindowFrameProps {
  win: SimWindow;
  isFocused: boolean;
  shiftArmed: boolean;
  utilityRunning: boolean;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  onFocus: (hwnd: string) => void;
  onMove: (hwnd: string, x: number, y: number) => void;
  onMinimizeTaskbar: (hwnd: string) => void;
  onMinimizeTray: (hwnd: string) => void;
  onToggleMaximize: (hwnd: string) => void;
  onClose: (hwnd: string) => void;
  onUpdateApp: (hwnd: string, updater: (w: SimWindow) => SimWindow) => void;
  onOpenSolutionFile: (fileId: string) => void;
}

const EXPLORER_ITEMS = [
  { name: 'TrayHide.sln', type: 'VS Solution', size: '2 KB', fileId: 'sln' },
  { name: 'Program.cs', type: 'C# Source', size: '1 KB', fileId: 'program' },
  { name: 'Win32Api.cs', type: 'C# P/Invoke', size: '9 KB', fileId: 'win32' },
  { name: 'MouseHookService.cs', type: 'C# Hook', size: '4 KB', fileId: 'mouse-hook' },
  { name: 'WindowManager.cs', type: 'C# Core', size: '11 KB', fileId: 'window-manager' },
  { name: 'build-release.ps1', type: 'PowerShell', size: '2 KB', fileId: 'build-ps1' },
];

export function SimWindowFrame({
  win,
  isFocused,
  shiftArmed,
  utilityRunning,
  audioEnabled,
  onToggleAudio,
  onFocus,
  onMove,
  onMinimizeTaskbar,
  onMinimizeTray,
  onToggleMaximize,
  onClose,
  onUpdateApp,
  onOpenSolutionFile,
}: SimWindowFrameProps) {
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  if (win.state === 'hidden-tray' || win.state === 'minimized-taskbar') {
    return null;
  }

  const isMaximized = win.state === 'maximized';

  const handleTitlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) {
      return;
    }
    onFocus(win.hwnd);
    if (isMaximized) {
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: win.x,
      originY: win.y,
    };
  };

  const handleTitlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag) {
      return;
    }
    const nextX = Math.max(8, Math.min(720, drag.originX + (e.clientX - drag.startX)));
    const nextY = Math.max(8, Math.min(340, drag.originY + (e.clientY - drag.startY)));
    onMove(win.hwnd, nextX, nextY);
  };

  const handleTitlePointerUp = () => {
    dragStateRef.current = null;
  };

  const handleMinimizeContextMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (utilityRunning && (e.shiftKey || shiftArmed)) {
      onMinimizeTray(win.hwnd);
    }
  };

  const handleMinimizeClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (utilityRunning && shiftArmed) {
      onMinimizeTray(win.hwnd);
      return;
    }
    onMinimizeTaskbar(win.hwnd);
  };

  // Calculator helper
  const pressCalcKey = (key: string) => {
    onUpdateApp(win.hwnd, (current) => {
      const display = current.calcDisplay ?? '0';
      const acc = current.calcAccumulator ?? null;
      const op = current.calcOperator ?? null;
      const waiting = current.calcWaitingOperand ?? false;

      if (key === 'C') {
        return {
          ...current,
          calcDisplay: '0',
          calcAccumulator: null,
          calcOperator: null,
          calcWaitingOperand: false,
        };
      }

      if (/^[0-9]$/.test(key)) {
        const nextDisplay = waiting || display === '0' ? key : (display + key).slice(0, 12);
        return { ...current, calcDisplay: nextDisplay, calcWaitingOperand: false };
      }

      if (key === '.') {
        if (waiting) {
          return { ...current, calcDisplay: '0.', calcWaitingOperand: false };
        }
        if (display.includes('.')) {
          return current;
        }
        return { ...current, calcDisplay: display + '.' };
      }

      const currentValue = parseFloat(display);
      const compute = (a: number, b: number, operator: string) => {
        if (operator === '+') return a + b;
        if (operator === '-') return a - b;
        if (operator === '×') return a * b;
        if (operator === '÷') return b === 0 ? 0 : Number((a / b).toFixed(6));
        return b;
      };

      if (key === '=') {
        if (acc !== null && op) {
          const result = compute(acc, currentValue, op);
          return {
            ...current,
            calcDisplay: String(result),
            calcAccumulator: null,
            calcOperator: null,
            calcWaitingOperand: true,
          };
        }
        return current;
      }

      if (['+', '-', '×', '÷'].includes(key)) {
        if (acc === null) {
          return {
            ...current,
            calcAccumulator: currentValue,
            calcOperator: key,
            calcWaitingOperand: true,
          };
        }
        if (op && !waiting) {
          const result = compute(acc, currentValue, op);
          return {
            ...current,
            calcDisplay: String(result),
            calcAccumulator: result,
            calcOperator: key,
            calcWaitingOperand: true,
          };
        }
        return { ...current, calcOperator: key, calcWaitingOperand: true };
      }

      return current;
    });
  };

  const trackIdx = win.spotifyTrackIndex ?? 0;
  const track = SPOTIFY_TRACKS[trackIdx];
  const posSec = win.spotifyPositionSec ?? 0;
  const progressPct = Math.min(100, (posSec / track.durationSec) * 100);

  return (
    <section
      aria-label={win.title}
      data-testid={`sim-window-${win.hwnd}`}
      onMouseDown={() => onFocus(win.hwnd)}
      style={
        isMaximized
          ? { inset: '0 0 48px 0', zIndex: win.zIndex }
          : {
              left: `${win.x}px`,
              top: `${win.y}px`,
              width: `${win.width}px`,
              height: `${win.height}px`,
              zIndex: win.zIndex,
            }
      }
      className={`absolute flex flex-col overflow-hidden bg-white/95 backdrop-blur-md border transition-shadow duration-150 ${
        isMaximized ? 'rounded-none' : 'rounded-lg'
      } ${
        isFocused
          ? 'border-slate-300 shadow-[0_14px_34px_rgba(15,23,42,0.18)]'
          : 'border-slate-200/90 shadow-[0_6px_18px_rgba(15,23,42,0.09)]'
      }`}
    >
      {/* Windows 11 Title Bar */}
      <div
        onPointerDown={handleTitlePointerDown}
        onPointerMove={handleTitlePointerMove}
        onPointerUp={handleTitlePointerUp}
        onDoubleClick={() => onToggleMaximize(win.hwnd)}
        className={`flex items-center justify-between h-9 pl-3 select-none border-b border-slate-200/80 ${
          isFocused ? 'bg-slate-50/95' : 'bg-slate-100/75'
        } ${isMaximized ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'}`}
      >
        <div className="flex items-center gap-2 min-w-0 pr-2">
          <AppGlyph kind={win.appKind} className="w-4 h-4 shrink-0" />
          <span className="text-xs font-medium text-slate-800 truncate">
            {win.title}
          </span>
        </div>

        <div className="flex items-center h-full shrink-0">
          <button
            type="button"
            onClick={handleMinimizeClick}
            onContextMenu={handleMinimizeContextMenu}
            title={
              utilityRunning
                ? 'Left-click: Minimize to taskbar | Shift + Right-click: Send to system tray'
                : 'Minimize to taskbar'
            }
            aria-label={`Minimize ${win.title} (Shift + Right-click to tray)`}
            data-testid={`minimize-btn-${win.hwnd}`}
            className={`h-full w-11 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
              shiftArmed && utilityRunning
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
            }`}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleMaximize(win.hwnd);
            }}
            aria-label={isMaximized ? `Restore down ${win.title}` : `Maximize ${win.title}`}
            className="h-full w-11 flex items-center justify-center text-slate-600 hover:bg-slate-200/80 hover:text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
          >
            {isMaximized ? (
              <Minimize2 className="w-3 h-3" />
            ) : (
              <Maximize2 className="w-3 h-3" />
            )}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose(win.hwnd);
            }}
            aria-label={`Close ${win.title}`}
            className="h-full w-11 flex items-center justify-center text-slate-600 hover:bg-red-600 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-red-600"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* App Content Body */}
      <div className="flex-1 min-h-0 overflow-hidden bg-white">
        {win.appKind === 'spotify' && (
          <div className="h-full flex flex-col justify-between p-4 bg-slate-900 text-slate-100">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-md bg-gradient-to-br from-emerald-500 to-teal-800 flex items-center justify-center shrink-0">
                <AppGlyph kind="spotify" className="w-7 h-7" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white truncate">{track.title}</p>
                <p className="text-xs text-slate-300 truncate">{track.artist}</p>
                <p className="text-[11px] text-emerald-400 mt-1 tabular-nums">
                  {win.spotifyPlaying ? 'Playing in active audio session' : 'Paused'}
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleAudio}
                aria-label={audioEnabled ? 'Mute Web Audio preview' : 'Unmute Web Audio preview'}
                className="p-2 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
                title={audioEnabled ? 'Mute background tone' : 'Play quiet ambient tone'}
              >
                {audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <div className="h-1.5 w-full rounded-full bg-slate-700 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-slate-400 font-mono tabular-nums mt-1">
                  <span data-testid="spotify-elapsed">{formatDuration(posSec)}</span>
                  <span>{formatDuration(track.durationSec)}</span>
                </div>
              </div>

              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  aria-label="Previous Spotify track"
                  onClick={() =>
                    onUpdateApp(win.hwnd, (w) => {
                      const prev =
                        ((w.spotifyTrackIndex ?? 0) - 1 + SPOTIFY_TRACKS.length) %
                        SPOTIFY_TRACKS.length;
                      return {
                        ...w,
                        spotifyTrackIndex: prev,
                        spotifyPositionSec: 0,
                        title: `Spotify — ${SPOTIFY_TRACKS[prev].title}`,
                      };
                    })
                  }
                  className="p-1.5 text-slate-300 hover:text-white transition-colors"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label={win.spotifyPlaying ? 'Pause Spotify playback' : 'Play Spotify playback'}
                  onClick={() =>
                    onUpdateApp(win.hwnd, (w) => ({ ...w, spotifyPlaying: !w.spotifyPlaying }))
                  }
                  className="w-8 h-8 rounded-full bg-white text-slate-900 flex items-center justify-center hover:bg-slate-200 transition-colors"
                >
                  {win.spotifyPlaying ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4 ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Next Spotify track"
                  onClick={() =>
                    onUpdateApp(win.hwnd, (w) => {
                      const next = ((w.spotifyTrackIndex ?? 0) + 1) % SPOTIFY_TRACKS.length;
                      return {
                        ...w,
                        spotifyTrackIndex: next,
                        spotifyPositionSec: 0,
                        title: `Spotify — ${SPOTIFY_TRACKS[next].title}`,
                      };
                    })
                  }
                  className="p-1.5 text-slate-300 hover:text-white transition-colors"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {win.appKind === 'notepad' && (
          <div className="h-full flex flex-col">
            <div className="px-3 py-1 bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500 flex items-center justify-between">
              <span>File · Edit · View</span>
              <span className="font-mono tabular-nums">UTF-8</span>
            </div>
            <textarea
              aria-label={`Editor content for ${win.title}`}
              value={win.notepadText ?? ''}
              onChange={(e) =>
                onUpdateApp(win.hwnd, (w) => ({ ...w, notepadText: e.target.value }))
              }
              className="flex-1 w-full p-3 text-xs font-mono text-slate-800 bg-white resize-none focus:outline-none leading-relaxed"
              spellCheck={false}
            />
          </div>
        )}

        {win.appKind === 'calculator' && (
          <div className="h-full flex flex-col p-2.5 bg-slate-50">
            <div className="px-2 py-2.5 text-right bg-white border border-slate-200 rounded-md mb-2">
              <div className="text-[10px] text-slate-400 font-mono h-3.5 tabular-nums">
                {win.calcAccumulator !== null && win.calcOperator
                  ? `${win.calcAccumulator} ${win.calcOperator}`
                  : ''}
              </div>
              <div
                data-testid="calculator-display"
                className="text-xl font-semibold text-slate-900 font-mono tabular-nums truncate"
              >
                {win.calcDisplay ?? '0'}
              </div>
            </div>
            <div className="grid grid-cols-4 gap-1.5 flex-1">
              {[
                'C', '÷', '×', '-',
                '7', '8', '9', '+',
                '4', '5', '6', '=',
                '1', '2', '3', '0',
              ].map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => pressCalcKey(key)}
                  aria-label={`Calculator key ${key}`}
                  className={`rounded text-xs font-medium font-mono transition-colors ${
                    key === '='
                      ? 'bg-blue-600 text-white hover:bg-blue-700'
                      : ['C', '÷', '×', '-', '+'].includes(key)
                        ? 'bg-slate-200/80 text-slate-800 hover:bg-slate-300/80'
                        : 'bg-white border border-slate-200 text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>
          </div>
        )}

        {win.appKind === 'explorer' && (
          <div className="h-full flex flex-col bg-white">
            <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-200 flex items-center gap-2 text-[11px] text-slate-600">
              <Folder className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="font-mono truncate">{win.explorerFolder}</span>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {EXPLORER_ITEMS.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => onOpenSolutionFile(item.fileId)}
                  className="w-full px-3 py-1.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors text-xs"
                >
                  <span className="flex items-center gap-2 text-slate-800 font-medium truncate">
                    <FileCode2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span className="truncate">{item.name}</span>
                  </span>
                  <span className="text-[11px] text-slate-500 font-mono tabular-nums shrink-0 ml-2">
                    {item.type} · {item.size}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
