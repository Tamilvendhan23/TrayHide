using System.Windows.Forms;
using TrayHide.Core;

namespace TrayHide;

internal static class Program
{
    private const string SingleInstanceMutexName = @"Local\TrayHide_SingleInstance_Mutex_v1";

    [STAThread]
    private static void Main()
    {
        using var instanceMutex = new Mutex(
            initiallyOwned: true,
            name: SingleInstanceMutexName,
            out bool createdNew);

        if (!createdNew)
        {
            // Another instance of TrayHide is already running in this user session.
            return;
        }

        ApplicationConfiguration.Initialize();

        using var context = new TrayApplicationContext();

        // Guarantee no hidden window is ever left orphaned if an unexpected exception occurs.
        AppDomain.CurrentDomain.UnhandledException += (_, _) =>
            context.RestoreAllForEmergencyExit();

        Application.ThreadException += (_, _) =>
            context.RestoreAllForEmergencyExit();

        Application.Run(context);
    }
}
