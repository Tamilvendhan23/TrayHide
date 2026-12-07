using System.Drawing;
using System.Drawing.Drawing2D;
using System.Reflection;
using System.Windows.Forms;
using TrayHide.Hooks;
using TrayHide.Models;

namespace TrayHide.Core;

/// <summary>
/// Headless WinForms ApplicationContext. Runs silently in the background with no main Form,
/// exposing only the system tray icon and right-click management menu.
/// </summary>
internal sealed class TrayApplicationContext : ApplicationContext
{
    private readonly MessageSinkWindow _messageSink;
    private readonly WindowManager _windowManager;
    private readonly MouseHookService _mouseHook;
    private readonly NotifyIcon _appTrayIcon;
    private readonly Icon _appIcon;
    private readonly ContextMenuStrip _trayMenu;
    private readonly ToolStripMenuItem _restoreAllItem;
    private readonly ToolStripMenuItem _hiddenAppsMenu;
    private readonly ToolStripMenuItem _startWithWindowsItem;
    private bool _isExiting;

    public TrayApplicationContext()
    {
        SynchronizationContext uiContext = SynchronizationContext.Current
            ?? new WindowsFormsSynchronizationContext();

        _messageSink = new MessageSinkWindow();
        _windowManager = new WindowManager(uiContext);
        _mouseHook = new MouseHookService(_messageSink.Handle);

        _messageSink.MinimizeRequested += OnMinimizeRequested;
        _messageSink.ExplorerRestarted += OnExplorerRestarted;
        _messageSink.SessionEnding += OnSessionEnding;
        _windowManager.HiddenWindowsChanged += RebuildHiddenApplicationsMenu;

        _appIcon = CreateUtilityTrayIcon();
        _trayMenu = new ContextMenuStrip();
        _restoreAllItem = new ToolStripMenuItem("Restore all windows", null, (_, _) => _windowManager.RestoreAllWindows());
        _hiddenAppsMenu = new ToolStripMenuItem("Hidden applications");
        _startWithWindowsItem = new ToolStripMenuItem("Start with Windows")
        {
            CheckOnClick = true,
            Checked = StartupManager.IsEnabled()
        };
        _startWithWindowsItem.Click += (_, _) =>
        {
            bool desired = _startWithWindowsItem.Checked;
            if (!StartupManager.SetEnabled(desired))
            {
                _startWithWindowsItem.Checked = !desired;
            }
        };

        var exitItem = new ToolStripMenuItem("Exit", null, (_, _) => ExitUtility());

        _trayMenu.Items.Add(_restoreAllItem);
        _trayMenu.Items.Add(_hiddenAppsMenu);
        _trayMenu.Items.Add(new ToolStripSeparator());
        _trayMenu.Items.Add(_startWithWindowsItem);
        _trayMenu.Items.Add(new ToolStripSeparator());
        _trayMenu.Items.Add(exitItem);

        _trayMenu.Opening += (_, _) =>
        {
            _windowManager.PruneClosedWindows();
            RebuildHiddenApplicationsMenu();
        };

        _appTrayIcon = new NotifyIcon
        {
            Icon = _appIcon,
            Text = "TrayHide",
            ContextMenuStrip = _trayMenu,
            Visible = true
        };

        RebuildHiddenApplicationsMenu();
        _mouseHook.Install();
    }

    public void RestoreAllForEmergencyExit()
    {
        try
        {
            _windowManager.RestoreAllWindows();
        }
        catch
        {
            // Never throw during unhandled exception recovery.
        }
    }

    private void OnMinimizeRequested(IntPtr hwnd) => _windowManager.TryMinimizeToTray(hwnd);

    private void OnExplorerRestarted()
    {
        // Re-register utility tray icon and all hidden window tray icons after explorer.exe restarts.
        try
        {
            _appTrayIcon.Visible = false;
            _appTrayIcon.Visible = true;
        }
        catch
        {
            // Ignore transient shell timing issues.
        }

        _windowManager.HandleExplorerRestart();
    }

    private void OnSessionEnding() => _windowManager.RestoreAllWindows();

    private void RebuildHiddenApplicationsMenu()
    {
        IReadOnlyCollection<HiddenWindowEntry> hidden = _windowManager.GetHiddenWindows();

        _restoreAllItem.Enabled = hidden.Count > 0;
        _restoreAllItem.Text = hidden.Count > 0
            ? $"Restore all windows ({hidden.Count})"
            : "Restore all windows";

        _hiddenAppsMenu.DropDownItems.Clear();

        if (hidden.Count == 0)
        {
            _hiddenAppsMenu.DropDownItems.Add(new ToolStripMenuItem("(No hidden windows)")
            {
                Enabled = false
            });
            return;
        }

        foreach (HiddenWindowEntry entry in hidden)
        {
            IntPtr handle = entry.Handle;
            var item = new ToolStripMenuItem(entry.Title);
            if (entry.OwnedIcon is not null)
            {
                item.Image = entry.OwnedIcon.ToBitmap();
            }
            item.Click += (_, _) => _windowManager.RestoreWindow(handle);
            _hiddenAppsMenu.DropDownItems.Add(item);
        }
    }

    private void ExitUtility()
    {
        if (_isExiting)
        {
            return;
        }

        _isExiting = true;
        ExitThread();
    }

    protected override void ExitThreadCore()
    {
        _mouseHook.Dispose();
        _windowManager.Dispose(); // Automatically restores every hidden window before exit.
        _messageSink.Dispose();

        _appTrayIcon.Visible = false;
        _appTrayIcon.Dispose();
        _trayMenu.Dispose();
        _appIcon.Dispose();

        base.ExitThreadCore();
    }

    /// <summary>
    /// Loads the embedded eye logo PNG (Assets/trayhide-eye.png) and scales it cleanly
    /// into a 32x32 system tray Icon, with an in-memory vector eye fallback.
    /// </summary>
    private static Icon CreateUtilityTrayIcon()
    {
        const string resourceName = "TrayHide.Assets.trayhide-eye.png";
        using var bitmap = new Bitmap(32, 32);

        using Stream? pngStream = Assembly.GetExecutingAssembly().GetManifestResourceStream(resourceName);
        if (pngStream is not null)
        {
            using var sourceImage = Image.FromStream(pngStream);
            using Graphics g = Graphics.FromImage(bitmap);
            g.SmoothingMode = SmoothingMode.HighQuality;
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            g.Clear(Color.Transparent);
            g.DrawImage(sourceImage, 0, 0, 32, 32);
        }
        else
        {
            using Graphics g = Graphics.FromImage(bitmap);
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.Clear(Color.Transparent);

            using var bgBrush = new SolidBrush(Color.FromArgb(0, 103, 192));
            using var eyePen = new Pen(Color.White, 2.2f);
            using var pupilBrush = new SolidBrush(Color.White);

            g.FillRectangle(bgBrush, 2, 2, 28, 28);
            using var eyePath = new GraphicsPath();
            eyePath.AddBezier(5, 16, 11, 8, 21, 8, 27, 16);
            eyePath.AddBezier(27, 16, 21, 24, 11, 24, 5, 16);
            g.DrawPath(eyePen, eyePath);
            g.FillEllipse(pupilBrush, 12, 12, 8, 8);
        }

        IntPtr hIcon = bitmap.GetHicon();
        try
        {
            using Icon temp = Icon.FromHandle(hIcon);
            return (Icon)temp.Clone();
        }
        finally
        {
            Native.Win32Api.DestroyIcon(hIcon);
        }
    }
}
