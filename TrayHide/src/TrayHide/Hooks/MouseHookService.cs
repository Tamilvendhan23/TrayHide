using System.ComponentModel;
using System.Runtime.InteropServices;
using TrayHide.Native;

namespace TrayHide.Hooks;

/// <summary>
/// Event-driven low-level mouse hook (WH_MOUSE_LL) that detects Shift + Right-Click
/// on any application's minimize button without polling or installing any keyboard hook.
/// </summary>
internal sealed class MouseHookService : IDisposable
{
    private readonly IntPtr _messageSinkHandle;
    private readonly Win32Api.LowLevelMouseProc _hookProc;
    private IntPtr _hookHandle;
    private bool _suppressNextRightButtonUp;
    private bool _disposed;

    public MouseHookService(IntPtr messageSinkHandle)
    {
        _messageSinkHandle = messageSinkHandle;
        // Pin delegate instance on a field to prevent GC collection while hook is active.
        _hookProc = HookCallback;
    }

    public void Install()
    {
        if (_hookHandle != IntPtr.Zero)
        {
            return;
        }

        IntPtr moduleHandle = Win32Api.GetModuleHandle(null);
        _hookHandle = Win32Api.SetWindowsHookEx(
            Win32Api.WH_MOUSE_LL,
            _hookProc,
            moduleHandle,
            0);

        if (_hookHandle == IntPtr.Zero)
        {
            throw new Win32Exception(
                Marshal.GetLastWin32Error(),
                "Failed to install low-level mouse hook.");
        }
    }

    private IntPtr HookCallback(int nCode, IntPtr wParam, IntPtr lParam)
    {
        if (nCode >= 0)
        {
            int message = wParam.ToInt32();

            // Fast-path: ignore mouse movement, wheel, and left-click immediately (zero idle CPU).
            if (message == Win32Api.WM_RBUTTONDOWN)
            {
                if (Win32Api.IsShiftKeyPressed())
                {
                    var hookData = Marshal.PtrToStructure<Win32Api.MSLLHOOKSTRUCT>(lParam);
                    IntPtr targetHwnd = Win32Api.WindowFromPoint(hookData.pt);

                    if (targetHwnd != IntPtr.Zero)
                    {
                        IntPtr rootHwnd = Win32Api.GetAncestor(targetHwnd, Win32Api.GA_ROOT);
                        if (rootHwnd != IntPtr.Zero &&
                            Win32Api.IsPointOnMinimizeButton(rootHwnd, hookData.pt))
                        {
                            // Post asynchronously so the hook returns in microseconds and never
                            // blocks Windows input dispatch or trips LowLevelHooksTimeout.
                            _suppressNextRightButtonUp = true;
                            Win32Api.PostMessage(
                                _messageSinkHandle,
                                Win32Api.WM_TRAYHIDE_MINIMIZE,
                                rootHwnd,
                                IntPtr.Zero);

                            return (IntPtr)1; // Swallow right-click so native titlebar menu stays closed.
                        }
                    }
                }
            }
            else if (message == Win32Api.WM_RBUTTONUP && _suppressNextRightButtonUp)
            {
                _suppressNextRightButtonUp = false;
                return (IntPtr)1;
            }
        }

        return Win32Api.CallNextHookEx(_hookHandle, nCode, wParam, lParam);
    }

    public void Dispose()
    {
        if (_disposed)
        {
            return;
        }

        _disposed = true;
        if (_hookHandle != IntPtr.Zero)
        {
            Win32Api.UnhookWindowsHookEx(_hookHandle);
            _hookHandle = IntPtr.Zero;
        }
    }
}
