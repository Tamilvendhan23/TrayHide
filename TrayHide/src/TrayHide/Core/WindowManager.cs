using System.Diagnostics;
using System.Drawing;
using System.Windows.Forms;
using TrayHide.Models;
using TrayHide.Native;

namespace TrayHide.Core;

/// <summary>
/// Manages hiding, restoring, icon extraction, Explorer restart recovery,
/// and event-driven process/window lifecycle cleanup with zero polling loops.
/// </summary>
internal sealed class WindowManager : IDisposable
{
    private readonly Dictionary<IntPtr, HiddenWindowEntry> _hiddenWindows = new();
    private readonly SynchronizationContext _uiContext;
    private readonly uint _currentProcessId;
    private readonly Win32Api.WinEventDelegate _winEventCallback;
    private IntPtr _destroyEventHook;
    private IntPtr _showEventHook;
    private bool _disposed;

    public event Action? HiddenWindowsChanged;

    public WindowManager(SynchronizationContext uiContext)
    {
        _uiContext = uiContext;
        _currentProcessId = (uint)Environment.ProcessId;
        _winEventCallback = OnWinEvent;

        InstallWinEventHooks();
    }

    public IReadOnlyCollection<HiddenWindowEntry> GetHiddenWindows() =>
        _hiddenWindows.Values.ToArray();

    /// <summary>
    /// Enumerates visible top-level candidate windows using native EnumWindows.
    /// Useful for diagnostics or verifying owned popup visibility without polling.
    /// </summary>
    public IReadOnlyList<IntPtr> EnumerateTopLevelWindows()
    {
        var results = new List<IntPtr>();
        Win32Api.EnumWindows((hwnd, _) =>
        {
            if (IsEligibleWindow(hwnd))
            {
                results.Add(hwnd);
            }
            return true;
        }, IntPtr.Zero);

        return results;
    }

    /// <summary>
    /// Hides a target window from the taskbar while keeping its process and audio/background
    /// threads running uninterrupted. Creates a dedicated tray icon without duplicates.
    /// </summary>
    public bool TryMinimizeToTray(IntPtr hwnd)
    {
        if (hwnd == IntPtr.Zero || _hiddenWindows.ContainsKey(hwnd))
        {
            return false; // Prevent duplicate tray icons for the same window handle.
        }

        if (!Win32Api.IsWindow(hwnd) || !IsEligibleWindow(hwnd))
        {
            return false;
        }

        _ = Win32Api.GetWindowThreadProcessId(hwnd, out uint processId);
        string title = Win32Api.GetWindowTitle(hwnd);
        string processName = ResolveProcessName(processId);

        // Snapshot exact window placement & extended style before hiding.
        var placement = Win32Api.WINDOWPLACEMENT.Create();
        Win32Api.GetWindowPlacement(hwnd, ref placement);
        IntPtr savedExStyle = Win32Api.GetWindowLongPtr(hwnd, Win32Api.GWL_EXSTYLE);
        bool wasMaximized = Win32Api.IsZoomed(hwnd);

        // Extract icon before hiding so WM_GETICON succeeds while the window is still visible.
        Icon? ownedIcon = TryExtractWindowIcon(hwnd, processId);
        Icon displayIcon = ownedIcon ?? SystemIcons.Application;

        // Build per-window system tray icon with double-click restore & right-click menu.
        var trayMenu = BuildWindowContextMenu(hwnd, string.IsNullOrWhiteSpace(title) ? processName : title);
        var notifyIcon = new NotifyIcon
        {
            Icon = displayIcon,
            Text = HiddenWindowEntry.FormatTrayTooltip(title, processName),
            ContextMenuStrip = trayMenu,
            Visible = true
        };

        notifyIcon.MouseDoubleClick += (_, e) =>
        {
            if (e.Button == MouseButtons.Left)
            {
                RestoreWindow(hwnd);
            }
        };

        // Attach kernel event-driven process exit watcher (zero polling).
        Process? watchedProcess = AttachProcessExitWatcher(hwnd, processId);

        var entry = new HiddenWindowEntry(
            hwnd,
            processId,
            string.IsNullOrWhiteSpace(title) ? processName : title,
            processName,
            placement,
            savedExStyle,
            wasMaximized,
            notifyIcon,
            ownedIcon,
            watchedProcess);

        _hiddenWindows[hwnd] = entry;

        // Hide the window without suspending or terminating its process.
        // Background tasks (e.g., Spotify audio playback) continue uninterrupted.
        Win32Api.ShowWindow(hwnd, Win32Api.SW_HIDE);

        HiddenWindowsChanged?.Invoke();
        return true;
    }

    /// <summary>
    /// Restores a previously hidden window to its exact original position, size, and state.
    /// </summary>
    public bool RestoreWindow(IntPtr hwnd)
    {
        if (!_hiddenWindows.Remove(hwnd, out HiddenWindowEntry? entry))
        {
            return false;
        }

        try
        {
            if (Win32Api.IsWindow(hwnd))
            {
                // Restore original extended window style if altered externally.
                IntPtr currentExStyle = Win32Api.GetWindowLongPtr(hwnd, Win32Api.GWL_EXSTYLE);
                if (currentExStyle != entry.SavedExStyle)
                {
                    Win32Api.SetWindowLongPtr(hwnd, Win32Api.GWL_EXSTYLE, entry.SavedExStyle);
                }

                // Restore exact coordinates and maximized/normal state.
                Win32Api.WINDOWPLACEMENT placement = entry.SavedPlacement;
                placement.showCmd = entry.WasMaximized
                    ? Win32Api.SW_SHOWMAXIMIZED
                    : Win32Api.SW_SHOWNORMAL;

                Win32Api.SetWindowPlacement(hwnd, ref placement);
                Win32Api.ShowWindow(
                    hwnd,
                    entry.WasMaximized ? Win32Api.SW_SHOWMAXIMIZED : Win32Api.SW_SHOW);

                if (Win32Api.IsIconic(hwnd))
                {
                    Win32Api.ShowWindow(hwnd, Win32Api.SW_RESTORE);
                }

                Win32Api.SetForegroundWindow(hwnd);
            }
        }
        finally
        {
            entry.Dispose();
            HiddenWindowsChanged?.Invoke();
        }

        return true;
    }

    /// <summary>
    /// Restores every hidden window safely (used by tray menu, utility exit, and shutdown).
    /// </summary>
    public void RestoreAllWindows()
    {
        IntPtr[] handles = _hiddenWindows.Keys.ToArray();
        foreach (IntPtr hwnd in handles)
        {
            RestoreWindow(hwnd);
        }
    }

    /// <summary>
    /// Re-registers all active hidden window tray icons after Windows Explorer restarts.
    /// </summary>
    public void HandleExplorerRestart()
    {
        PruneClosedWindows();

        foreach (HiddenWindowEntry entry in _hiddenWindows.Values)
        {
            try
            {
                entry.TrayIcon.Visible = false;
                entry.TrayIcon.Visible = true;
            }
            catch
            {
                // Best-effort shell re-registration.
            }
        }
    }

    /// <summary>
    /// Removes stale tray icons for windows that were closed externally while minimized.
    /// </summary>
    public void PruneClosedWindows()
    {
        IntPtr[] staleHandles = _hiddenWindows.Keys
            .Where(hwnd => !Win32Api.IsWindow(hwnd))
            .ToArray();

        if (staleHandles.Length == 0)
        {
            return;
        }

        foreach (IntPtr hwnd in staleHandles)
        {
            RemoveEntryOnly(hwnd);
        }
    }

    private void RemoveEntryOnly(IntPtr hwnd)
    {
        if (_hiddenWindows.Remove(hwnd, out HiddenWindowEntry? entry))
        {
            entry.Dispose();
            HiddenWindowsChanged?.Invoke();
        }
    }

    private ContextMenuStrip BuildWindowContextMenu(IntPtr hwnd, string title)
    {
        var menu = new ContextMenuStrip();

        var restoreItem = new ToolStripMenuItem("Restore window");
        restoreItem.Font = new Font(restoreItem.Font, FontStyle.Bold);
        restoreItem.Click += (_, _) => RestoreWindow(hwnd);

        var closeItem = new ToolStripMenuItem("Close application window");
        closeItem.Click += (_, _) =>
        {
            // Restore handle tracking cleanup and send polite WM_CLOSE to the app window.
            RemoveEntryOnly(hwnd);
            if (Win32Api.IsWindow(hwnd))
            {
                Win32Api.PostMessage(hwnd, Win32Api.WM_CLOSE, IntPtr.Zero, IntPtr.Zero);
            }
        };

        menu.Items.Add(restoreItem);
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add(closeItem);

        return menu;
    }

    private bool IsEligibleWindow(IntPtr hwnd)
    {
        bool isVisible = Win32Api.IsWindowVisible(hwnd);
        long style = Win32Api.GetWindowLongPtr(hwnd, Win32Api.GWL_STYLE).ToInt64();
        long exStyle = Win32Api.GetWindowLongPtr(hwnd, Win32Api.GWL_EXSTYLE).ToInt64();
        bool isChild = (style & Win32Api.WS_CHILD) != 0;
        bool isToolWindow = (exStyle & Win32Api.WS_EX_TOOLWINDOW) != 0;
        bool hasOwner = Win32Api.GetWindow(hwnd, Win32Api.GW_OWNER) != IntPtr.Zero;

        _ = Win32Api.GetWindowThreadProcessId(hwnd, out uint pid);
        string className = Win32Api.GetWindowClassName(hwnd);
        string title = Win32Api.GetWindowTitle(hwnd);

        var descriptor = new WindowFilterPolicy.WindowDescriptor(
            hwnd,
            pid,
            className,
            title,
            isVisible,
            isChild,
            isToolWindow,
            hasOwner);

        return WindowFilterPolicy.CanMinimizeWindow(descriptor, _currentProcessId);
    }

    private void InstallWinEventHooks()
    {
        uint flags = Win32Api.WINEVENT_OUTOFCONTEXT | Win32Api.WINEVENT_SKIPOWNPROCESS;

        _destroyEventHook = Win32Api.SetWinEventHook(
            Win32Api.EVENT_OBJECT_DESTROY,
            Win32Api.EVENT_OBJECT_DESTROY,
            IntPtr.Zero,
            _winEventCallback,
            0,
            0,
            flags);

        _showEventHook = Win32Api.SetWinEventHook(
            Win32Api.EVENT_OBJECT_SHOW,
            Win32Api.EVENT_OBJECT_SHOW,
            IntPtr.Zero,
            _winEventCallback,
            0,
            0,
            flags);
    }

    private void OnWinEvent(
        IntPtr hWinEventHook,
        uint eventType,
        IntPtr hwnd,
        int idObject,
        int idChild,
        uint dwEventThread,
        uint dwmsEventTime)
    {
        if (idObject != Win32Api.OBJID_WINDOW || hwnd == IntPtr.Zero)
        {
            return;
        }

        if (!_hiddenWindows.ContainsKey(hwnd))
        {
            return;
        }

        // If a hidden window closes externally or unhides itself (e.g. single-instance activation),
        // dispose its tray icon immediately without waiting for any timer.
        if (eventType == Win32Api.EVENT_OBJECT_DESTROY || eventType == Win32Api.EVENT_OBJECT_SHOW)
        {
            _uiContext.Post(_ => RemoveEntryOnly(hwnd), null);
        }
    }

    private Process? AttachProcessExitWatcher(IntPtr hwnd, uint processId)
    {
        try
        {
            var process = Process.GetProcessById((int)processId);
            process.EnableRaisingEvents = true;
            process.Exited += (_, _) => _uiContext.Post(_ => RemoveEntryOnly(hwnd), null);
            return process;
        }
        catch
        {
            // Protected or higher-integrity processes may disallow Process.Exited subscription;
            // WinEventHook (EVENT_OBJECT_DESTROY) and menu-open IsWindow pruning still clean up safely.
            return null;
        }
    }

    private static string ResolveProcessName(uint processId)
    {
        try
        {
            using var process = Process.GetProcessById((int)processId);
            return process.ProcessName;
        }
        catch
        {
            return $"PID {processId}";
        }
    }

    private static Icon? TryExtractWindowIcon(IntPtr hwnd, uint processId)
    {
        IntPtr hIcon = IntPtr.Zero;

        // 1. Try WM_GETICON (small, then small2, then big) with short timeout.
        foreach (int iconType in new[] { Win32Api.ICON_SMALL, Win32Api.ICON_SMALL2, Win32Api.ICON_BIG })
        {
            IntPtr sent = Win32Api.SendMessageTimeout(
                hwnd,
                Win32Api.WM_GETICON,
                (IntPtr)iconType,
                IntPtr.Zero,
                Win32Api.SMTO_ABORTIFHUNG,
                100,
                out IntPtr result);

            if (sent != IntPtr.Zero && result != IntPtr.Zero)
            {
                hIcon = result;
                break;
            }
        }

        // 2. Fallback to window class icon handle.
        if (hIcon == IntPtr.Zero)
        {
            hIcon = Win32Api.GetClassLongPtr(hwnd, Win32Api.GCLP_HICONSM);
        }
        if (hIcon == IntPtr.Zero)
        {
            hIcon = Win32Api.GetClassLongPtr(hwnd, Win32Api.GCLP_HICON);
        }

        if (hIcon != IntPtr.Zero)
        {
            try
            {
                using Icon temp = Icon.FromHandle(hIcon);
                return (Icon)temp.Clone(); // Clone owns its own GDI handle safely.
            }
            catch
            {
                // Fall through to executable icon extraction.
            }
        }

        // 3. Fallback to associated executable icon.
        try
        {
            using var process = Process.GetProcessById((int)processId);
            string? exePath = process.MainModule?.FileName;
            if (!string.IsNullOrWhiteSpace(exePath))
            {
                return Icon.ExtractAssociatedIcon(exePath);
            }
        }
        catch
        {
            // Ignore access errors for UWP/Store apps and use default icon.
        }

        return null;
    }

    public void Dispose()
    {
        if (_disposed)
        {
            return;
        }

        _disposed = true;

        if (_destroyEventHook != IntPtr.Zero)
        {
            Win32Api.UnhookWinEvent(_destroyEventHook);
            _destroyEventHook = IntPtr.Zero;
        }

        if (_showEventHook != IntPtr.Zero)
        {
            Win32Api.UnhookWinEvent(_showEventHook);
            _showEventHook = IntPtr.Zero;
        }

        RestoreAllWindows();
    }
}
