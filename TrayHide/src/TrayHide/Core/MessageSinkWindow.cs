using System.Windows.Forms;
using TrayHide.Native;

namespace TrayHide.Core;

/// <summary>
/// Hidden top-level NativeWindow acting as an event-driven message sink for:
/// 1. Custom WM_TRAYHIDE_MINIMIZE messages posted from MouseHookService.
/// 2. Broadcast "TaskbarCreated" messages fired whenever Windows Explorer restarts.
/// 3. WM_QUERYENDSESSION / WM_ENDSESSION during Windows sign-out or shutdown.
/// </summary>
internal sealed class MessageSinkWindow : NativeWindow, IDisposable
{
    private readonly uint _taskbarCreatedMessage;
    private bool _disposed;

    public event Action<IntPtr>? MinimizeRequested;
    public event Action? ExplorerRestarted;
    public event Action? SessionEnding;

    public MessageSinkWindow()
    {
        _taskbarCreatedMessage = Win32Api.RegisterWindowMessage("TaskbarCreated");

        // Must be a top-level hidden window (not HWND_MESSAGE) so Windows broadcasts
        // the TaskbarCreated message to it when explorer.exe restarts.
        CreateHandle(new CreateParams
        {
            Caption = "TrayHide_MessageSink",
            Style = 0,
            ExStyle = (int)Win32Api.WS_EX_TOOLWINDOW
        });
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == (int)Win32Api.WM_TRAYHIDE_MINIMIZE)
        {
            MinimizeRequested?.Invoke(m.WParam);
            return;
        }

        if (_taskbarCreatedMessage != 0 && m.Msg == (int)_taskbarCreatedMessage)
        {
            ExplorerRestarted?.Invoke();
        }
        else if (m.Msg == (int)Win32Api.WM_QUERYENDSESSION || m.Msg == (int)Win32Api.WM_ENDSESSION)
        {
            SessionEnding?.Invoke();
        }

        base.WndProc(ref m);
    }

    public void Dispose()
    {
        if (_disposed)
        {
            return;
        }

        _disposed = true;
        if (Handle != IntPtr.Zero)
        {
            DestroyHandle();
        }
    }
}
