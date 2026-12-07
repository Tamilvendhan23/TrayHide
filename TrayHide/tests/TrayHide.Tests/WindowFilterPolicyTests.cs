using TrayHide.Core;
using Xunit;

namespace TrayHide.Tests;

public sealed class WindowFilterPolicyTests
{
    private const uint TrayHidePid = 4242;

    [Theory]
    [InlineData("Chrome_WidgetWin_1", "Spotify Premium")]
    [InlineData("Notepad", "notes.txt - Notepad")]
    [InlineData("ApplicationFrameWindow", "Calculator")]
    [InlineData("CabinetWClass", "Projects - File Explorer")]
    public void AllowsStandardApplicationWindows(string className, string title)
    {
        var window = new WindowFilterPolicy.WindowDescriptor(
            Handle: 0x001A0B2C,
            ProcessId: 9001,
            ClassName: className,
            Title: title,
            IsVisible: true,
            IsChild: false,
            IsToolWindow: false,
            HasOwner: false);

        Assert.True(WindowFilterPolicy.CanMinimizeWindow(window, TrayHidePid));
    }

    [Theory]
    [InlineData("Shell_TrayWnd")]
    [InlineData("Shell_SecondaryTrayWnd")]
    [InlineData("Progman")]
    [InlineData("WorkerW")]
    [InlineData("NotifyIconOverflowWindow")]
    public void BlocksWindowsShellSurfaces(string shellClass)
    {
        var window = new WindowFilterPolicy.WindowDescriptor(
            Handle: 0x00010020,
            ProcessId: 1200,
            ClassName: shellClass,
            Title: string.Empty,
            IsVisible: true,
            IsChild: false,
            IsToolWindow: false,
            HasOwner: false);

        Assert.False(WindowFilterPolicy.CanMinimizeWindow(window, TrayHidePid));
    }

    [Fact]
    public void BlocksOwnProcessAndInvisibleOrChildWindows()
    {
        var ownWindow = new WindowFilterPolicy.WindowDescriptor(
            Handle: 0x00050010,
            ProcessId: TrayHidePid,
            ClassName: "WindowsForms10.Window.8.app.0",
            Title: "TrayHide_MessageSink",
            IsVisible: true,
            IsChild: false,
            IsToolWindow: true,
            HasOwner: false);

        var childWindow = new WindowFilterPolicy.WindowDescriptor(
            Handle: 0x00050011,
            ProcessId: 8800,
            ClassName: "Edit",
            Title: string.Empty,
            IsVisible: true,
            IsChild: true,
            IsToolWindow: false,
            HasOwner: false);

        Assert.False(WindowFilterPolicy.CanMinimizeWindow(ownWindow, TrayHidePid));
        Assert.False(WindowFilterPolicy.CanMinimizeWindow(childWindow, TrayHidePid));
    }
}
