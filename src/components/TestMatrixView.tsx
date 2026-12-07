import { CheckCircle2, Circle, Play } from 'lucide-react';
import type { VerificationMatrixState } from '../simulation/windowManager';

interface TestMatrixViewProps {
  verification: VerificationMatrixState;
  onGoToSimulator: () => void;
}

interface TestCaseRow {
  id: keyof VerificationMatrixState;
  target: string;
  windowClass: string;
  scenario: string;
  expectedOutcome: string;
}

const TEST_CASES: TestCaseRow[] = [
  {
    id: 'spotifyHiddenWithPlayback',
    target: 'Spotify (Background Playback)',
    windowClass: 'Chrome_WidgetWin_1',
    scenario: 'Hold Shift + Right-click Spotify Minimize while a track is playing.',
    expectedOutcome: 'Taskbar icon disappears while audio playback timer keeps advancing uninterrupted.',
  },
  {
    id: 'spotifyRestored',
    target: 'Spotify (Restore Placement)',
    windowClass: 'Chrome_WidgetWin_1',
    scenario: 'Double-click Spotify system tray icon or use right-click Restore.',
    expectedOutcome: 'Window restores to exact previous coordinates and maximized/normal state.',
  },
  {
    id: 'notepadHiddenRestored',
    target: 'Notepad',
    windowClass: 'Notepad',
    scenario: 'Edit unsaved text, hide to tray via Shift + Right-click, then restore.',
    expectedOutcome: 'Unsaved buffer remains intact; window returns to foreground cleanly.',
  },
  {
    id: 'calculatorHiddenRestored',
    target: 'Windows Calculator',
    windowClass: 'ApplicationFrameWindow',
    scenario: 'Enter calculation, hide UWP frame via TITLEBARINFOEX fallback, then restore.',
    expectedOutcome: 'Calculation state is preserved and taskbar entry reappears upon restore.',
  },
  {
    id: 'explorerHiddenRestored',
    target: 'File Explorer',
    windowClass: 'CabinetWClass',
    scenario: 'Hide File Explorer folder window to tray and restore.',
    expectedOutcome: 'Folder navigation state preserved; no interference with Windows shell taskbar.',
  },
  {
    id: 'multiWindowHandled',
    target: 'Multiple Windows (Same App)',
    windowClass: 'Notepad (2+ HWNDs)',
    scenario: 'Spawn a second Notepad window and minimize both windows to the system tray.',
    expectedOutcome: 'Two distinct tray icons created per HWND without duplicates; independent restore.',
  },
  {
    id: 'explorerRestartRecovered',
    target: 'Explorer Restart Recovery',
    windowClass: 'WM_TASKBARCREATED',
    scenario: 'Trigger Restart Explorer while one or more windows are hidden in the tray.',
    expectedOutcome: 'TrayHide and all hidden window tray icons automatically re-register on taskbar reload.',
  },
  {
    id: 'externalCloseCleaned',
    target: 'External Process Termination',
    windowClass: 'EVENT_OBJECT_DESTROY',
    scenario: 'Close a hidden application externally while it resides in the system tray.',
    expectedOutcome: 'Stale tray icon is immediately disposed without polling timers.',
  },
  {
    id: 'restoreAllVerified',
    target: 'Restore All / Utility Exit',
    windowClass: 'ExitThreadCore()',
    scenario: 'Choose Restore all windows or Exit from TrayHide’s right-click tray menu.',
    expectedOutcome: 'All hidden windows restore safely so zero windows are ever left orphaned.',
  },
];

export function TestMatrixView({ verification, onGoToSimulator }: TestMatrixViewProps) {
  const verifiedCount = TEST_CASES.filter((c) => verification[c.id]).length;

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-lg px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Interactive Windows 11 Verification Matrix
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Test each target application inside the Desktop Simulator — rows update automatically as each requirement is verified.
          </p>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="text-right font-mono tabular-nums">
            <div className="text-sm font-semibold text-slate-900">
              {verifiedCount} / {TEST_CASES.length} Verified
            </div>
            <div className="text-[11px] text-slate-500">Live simulator state</div>
          </div>

          <button
            type="button"
            onClick={onGoToSimulator}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run in Simulator</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 font-medium">
                <th className="py-2.5 px-5">Target</th>
                <th className="py-2.5 px-4">Win32 Class / Hook</th>
                <th className="py-2.5 px-4">Test Scenario</th>
                <th className="py-2.5 px-4">Expected Behavior</th>
                <th className="py-2.5 px-5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {TEST_CASES.map((tc) => {
                const passed = verification[tc.id];
                return (
                  <tr key={tc.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5 font-medium text-slate-900 whitespace-nowrap">
                      {tc.target}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      {tc.windowClass}
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-[260px]">
                      {tc.scenario}
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-[280px]">
                      {tc.expectedOutcome}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 font-medium ${
                          passed ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {passed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-300" />
                        )}
                        <span>{passed ? 'Verified' : 'Pending'}</span>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
