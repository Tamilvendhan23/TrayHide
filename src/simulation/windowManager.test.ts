import test from 'node:test';
import assert from 'node:assert/strict';
import {
  closeWindow,
  createInitialSimulationState,
  exitUtility,
  minimizeWindowToTray,
  moveWindow,
  restoreAllWindows,
  restoreWindowFromTray,
  simulateExplorerRestart,
  spawnSecondNotepad,
  tickBackgroundProcesses,
  toggleMaximizeWindow,
  toggleStartWithWindows,
} from './windowManager';

test('initial state starts with Start with Windows disabled by default and 4 test apps', () => {
  const state = createInitialSimulationState();
  assert.equal(state.startWithWindows, false);
  assert.equal(state.utilityRunning, true);
  assert.equal(state.windows.length, 4);
  assert.equal(state.trayOrder.length, 0);
});

test('minimizing Spotify hides it from taskbar, prevents duplicates, keeps playback ticking, and restores exact placement', () => {
  let state = createInitialSimulationState();
  const spotifyHwnd = '0x001A0B2C';

  // Move Spotify to a custom position and maximize it
  state = moveWindow(state, spotifyHwnd, 145, 88);
  state = toggleMaximizeWindow(state, spotifyHwnd);

  // Minimize to tray
  state = minimizeWindowToTray(state, spotifyHwnd);
  assert.deepEqual(state.trayOrder, [spotifyHwnd]);

  // Duplicate minimize call must not create duplicate tray icons
  state = minimizeWindowToTray(state, spotifyHwnd);
  assert.deepEqual(state.trayOrder, [spotifyHwnd]);

  const hiddenSpotify = state.windows.find((w) => w.hwnd === spotifyHwnd)!;
  assert.equal(hiddenSpotify.state, 'hidden-tray');
  const startSec = hiddenSpotify.spotifyPositionSec!;

  // Background audio playback continues advancing while hidden
  state = tickBackgroundProcesses(state);
  state = tickBackgroundProcesses(state);
  const tickedSpotify = state.windows.find((w) => w.hwnd === spotifyHwnd)!;
  assert.equal(tickedSpotify.spotifyPositionSec, startSec + 2);
  assert.equal(state.verification.spotifyHiddenWithPlayback, true);

  // Restore preserves exact maximized state and previous normal coordinates
  state = restoreWindowFromTray(state, spotifyHwnd);
  const restored = state.windows.find((w) => w.hwnd === spotifyHwnd)!;
  assert.equal(restored.state, 'maximized');
  assert.equal(restored.x, 145);
  assert.equal(restored.y, 88);
  assert.equal(state.trayOrder.length, 0);
  assert.equal(state.verification.spotifyRestored, true);
});

test('supports multiple windows of the same application without duplicate tray icons', () => {
  let state = createInitialSimulationState();
  state = spawnSecondNotepad(state);

  const notepads = state.windows.filter((w) => w.appKind === 'notepad');
  assert.equal(notepads.length, 2);

  state = minimizeWindowToTray(state, notepads[0].hwnd);
  state = minimizeWindowToTray(state, notepads[1].hwnd);

  assert.equal(state.trayOrder.length, 2);
  assert.notEqual(state.trayOrder[0], state.trayOrder[1]);

  state = restoreAllWindows(state);
  assert.equal(state.trayOrder.length, 0);
  assert.equal(state.verification.multiWindowHandled, true);
  assert.equal(state.verification.restoreAllVerified, true);
});

test('handles external close while minimized, Explorer restart, and auto-restore on utility exit', () => {
  let state = createInitialSimulationState();
  state = minimizeWindowToTray(state, '0x002F1084'); // Notepad
  state = minimizeWindowToTray(state, '0x003B4410'); // Calculator

  // Simulate Explorer restart while 2 windows are hidden
  state = simulateExplorerRestart(state);
  assert.equal(state.explorerRestartCount, 1);
  assert.equal(state.trayOrder.length, 2);
  assert.equal(state.verification.explorerRestartRecovered, true);

  // External process termination cleans up tray icon cleanly
  state = closeWindow(state, '0x003B4410', true);
  assert.deepEqual(state.trayOrder, ['0x002F1084']);
  assert.equal(state.verification.externalCloseCleaned, true);

  // Exiting TrayHide automatically restores all remaining hidden windows
  state = exitUtility(state);
  assert.equal(state.utilityRunning, false);
  assert.equal(state.trayOrder.length, 0);
  const notepad = state.windows.find((w) => w.hwnd === '0x002F1084')!;
  assert.equal(notepad.state, 'normal');

  // Start with Windows toggle works cleanly
  state = toggleStartWithWindows(state);
  assert.equal(state.startWithWindows, true);
});
