namespace TrayHide.Core;

/// <summary>
/// Pure policy deciding whether a top-level HWND is safe to minimize to the system tray.
/// Protects Windows shell surfaces (Desktop, Taskbar, Start menu, TrayHide itself) from being hidden.
/// </summary>
public static class WindowFilterPolicy
{
    private static readonly HashSet<string> ExcludedClassNames = new(StringComparer.OrdinalIgnoreCase)
    {
        "Shell_TrayWnd",
        "Shell_SecondaryTrayWnd",
        "Progman",
        "WorkerW",
        "DV2ControlHost",
        "Windows.UI.Core.CoreWindow",
        "Shell_InputSwitchTopLevelWindow",
        "NotifyIconOverflowWindow",
        "TopLevelWindowForOverflowXamlIsland",
        "Xaml_WindowedPopupClass",
        "MultitaskingViewFrame",
        "TaskListThumbnailWnd"
    };

    public readonly record struct WindowDescriptor(
        nint Handle,
        uint ProcessId,
        string ClassName,
        string Title,
        bool IsVisible,
        bool IsChild,
        bool IsToolWindow,
        bool HasOwner);

    /// <summary>
    /// Returns true if the target window represents a standard user application window eligible
    /// for minimize-to-tray, and false for shell surfaces, popups, or TrayHide's own process.
    /// </summary>
    public static bool CanMinimizeWindow(WindowDescriptor window, uint currentProcessId)
    {
        if (window.Handle == 0 || !window.IsVisible || window.IsChild)
        {
            return false;
        }

        if (window.ProcessId == 0 || window.ProcessId == currentProcessId)
        {
            return false;
        }

        if (string.IsNullOrWhiteSpace(window.ClassName) || ExcludedClassNames.Contains(window.ClassName))
        {
            return false;
        }

        // Skip floating tool palettes and owned child dialogs unless explicitly top-level app windows.
        if (window.IsToolWindow && window.HasOwner)
        {
            return false;
        }

        return true;
    }
}
