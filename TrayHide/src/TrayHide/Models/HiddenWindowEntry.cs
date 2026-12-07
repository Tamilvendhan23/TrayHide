using System.Diagnostics;
using System.Drawing;
using System.Windows.Forms;
using TrayHide.Native;

namespace TrayHide.Models;

/// <summary>
/// Tracks a single application window currently minimized to the Windows system tray.
/// Owns its dedicated NotifyIcon, extracted Icon clone, and optional process exit watcher.
/// </summary>
internal sealed class HiddenWindowEntry : IDisposable
{
    private bool _disposed;

    public HiddenWindowEntry(
        IntPtr handle,
        uint processId,
        string title,
        string processName,
        Win32Api.WINDOWPLACEMENT savedPlacement,
        IntPtr savedExStyle,
        bool wasMaximized,
        NotifyIcon trayIcon,
        Icon? ownedIcon,
        Process? watchedProcess)
    {
        Handle = handle;
        ProcessId = processId;
        Title = title;
        ProcessName = processName;
        SavedPlacement = savedPlacement;
        SavedExStyle = savedExStyle;
        WasMaximized = wasMaximized;
        TrayIcon = trayIcon;
        OwnedIcon = ownedIcon;
        WatchedProcess = watchedProcess;
        HiddenAt = DateTimeOffset.UtcNow;
    }

    public IntPtr Handle { get; }
    public uint ProcessId { get; }
    public string Title { get; }
    public string ProcessName { get; }
    public Win32Api.WINDOWPLACEMENT SavedPlacement { get; }
    public IntPtr SavedExStyle { get; }
    public bool WasMaximized { get; }
    public NotifyIcon TrayIcon { get; }
    public Icon? OwnedIcon { get; }
    public Process? WatchedProcess { get; }
    public DateTimeOffset HiddenAt { get; }

    /// <summary>
    /// Truncates tooltip text to Windows NotifyIcon's 63-character limit safely.
    /// </summary>
    public static string FormatTrayTooltip(string title, string processName)
    {
        string raw = string.IsNullOrWhiteSpace(title) ? processName : title;
        const int maxLen = 63;
        return raw.Length <= maxLen ? raw : raw[..(maxLen - 1)] + "…";
    }

    public void Dispose()
    {
        if (_disposed)
        {
            return;
        }

        _disposed = true;

        try
        {
            TrayIcon.Visible = false;
            TrayIcon.ContextMenuStrip?.Dispose();
            TrayIcon.Dispose();
        }
        catch
        {
            // Ignore cleanup errors if Explorer shell is restarting.
        }

        OwnedIcon?.Dispose();

        try
        {
            if (WatchedProcess is not null)
            {
                WatchedProcess.EnableRaisingEvents = false;
                WatchedProcess.Dispose();
            }
        }
        catch
        {
            // Process handle may already be closed.
        }
    }
}
