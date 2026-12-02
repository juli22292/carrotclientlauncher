using System;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Reflection;
using System.Security.Cryptography;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

[assembly: AssemblyTitle("CarrotClientLauncher Setup")]
[assembly: AssemblyProduct("CarrotClientLauncher")]
[assembly: AssemblyDescription("Downloads and installs the latest CarrotClientLauncher release.")]
[assembly: AssemblyVersion("1.0.0.0")]

namespace CarrotClientLauncher.Setup
{
    internal static class Program
    {
        [STAThread]
        private static void Main()
        {
            ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new SetupWindow());
        }
    }

    internal sealed class SetupWindow : Form
    {
        private readonly bool german = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "de";
        private readonly Label status;
        private readonly ProgressBar progress;
        private readonly Button retry;
        private readonly Button cancel;
        private CancellationTokenSource operation;
        private bool closing;
        private bool installing;

        private string TextFor(string de, string en) { return german ? de : en; }

        internal SetupWindow()
        {
            Text = "CarrotClientLauncher Setup";
            ClientSize = new Size(480, 201);
            AutoScaleMode = AutoScaleMode.Dpi;
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            MinimizeBox = false;
            StartPosition = FormStartPosition.CenterScreen;
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);

            var layout = new TableLayoutPanel
            {
                ColumnCount = 1,
                RowCount = 4,
                Dock = DockStyle.Fill,
                Padding = new Padding(20, 15, 20, 12)
            };
            layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            var heading = new Label
            {
                Text = "CarrotClientLauncher",
                AutoSize = true,
                Font = new Font("Segoe UI", 13F, FontStyle.Bold),
                Margin = new Padding(0, 0, 0, 10)
            };
            status = new Label { Dock = DockStyle.Fill, Margin = new Padding(0, 0, 0, 8) };
            progress = new ProgressBar
            {
                Dock = DockStyle.Top,
                Height = 14,
                Style = ProgressBarStyle.Marquee,
                Margin = new Padding(0, 0, 0, 10)
            };
            retry = new Button { AutoSize = true, Text = TextFor("Erneut versuchen", "Try again"), Visible = false };
            retry.Click += async (sender, args) => await InstallLatestAsync();
            cancel = new Button { AutoSize = true, Text = TextFor("Abbrechen", "Cancel") };
            cancel.Click += (sender, args) => Close();
            CancelButton = cancel;
            var buttons = new FlowLayoutPanel { AutoSize = true, Dock = DockStyle.Fill, FlowDirection = FlowDirection.RightToLeft };
            buttons.Controls.Add(cancel);
            buttons.Controls.Add(retry);
            layout.Controls.Add(heading);
            layout.Controls.Add(status);
            layout.Controls.Add(progress);
            layout.Controls.Add(buttons);
            Controls.Add(layout);

            Shown += async (sender, args) => await InstallLatestAsync();
            FormClosing += (sender, args) =>
            {
                if (installing)
                {
                    args.Cancel = true;
                    return;
                }
                if (operation != null)
                {
                    // Allow the request and its file handles to finish closing.
                    args.Cancel = true;
                    closing = true;
                    cancel.Enabled = false;
                    operation.Cancel();
                    status.Text = TextFor("Der Download wird abgebrochen …", "Cancelling the download …");
                }
            };
        }

        private async Task InstallLatestAsync()
        {
            if (operation != null) return;
            operation = new CancellationTokenSource(TimeSpan.FromMinutes(20));
            var cancellation = operation.Token;
            string directory = null;
            string installer = null;
            bool success = false;
            try
            {
                retry.Visible = false;
                cancel.Text = TextFor("Abbrechen", "Cancel");
                status.Text = TextFor("Die neueste Version wird gesucht …", "Checking for the latest version …");
                progress.Style = ProgressBarStyle.Marquee;
                using (var source = new ReleaseSource(PinnedKey.Parameters))
                {
                    var release = await source.GetLatestAsync(cancellation);
                    directory = Path.Combine(Path.GetTempPath(), "CarrotClientLauncher-Setup-" + Guid.NewGuid().ToString("N"));
                    Directory.CreateDirectory(directory);
                    installer = Path.Combine(directory, ReleaseManifest.InstallerName);
                    progress.Value = 0;
                    progress.Style = ProgressBarStyle.Continuous;
                    var downloadProgress = new Progress<int>(percent =>
                    {
                        if (!closing) progress.Value = percent;
                    });
                    status.Text = string.Format(TextFor("Version {0} wird heruntergeladen …", "Downloading version {0} …"), release.Version);
                    await source.DownloadAsync(release, installer, downloadProgress, cancellation);
                    status.Text = TextFor("Der Download wird geprüft …", "Verifying the download …");
                    using (var downloaded = File.Open(installer, FileMode.Open, FileAccess.Read, FileShare.Read))
                    {
                        await Task.Run(() => release.VerifyInstaller(downloaded), cancellation);
                        cancellation.ThrowIfCancellationRequested();
                        // Keep the verified file open without write or delete sharing
                        // until Windows has opened it as an executable.
                        using (var process = Process.Start(new ProcessStartInfo
                        {
                            FileName = installer,
                            WorkingDirectory = directory,
                            UseShellExecute = true
                        }))
                        {
                            if (process == null) throw new InvalidOperationException("The installer did not start.");
                            installing = true;
                            cancel.Enabled = false;
                            status.Text = TextFor("Folge den Schritten im Installationsfenster.", "Follow the steps in the installation window.");
                            await Task.Run(() => process.WaitForExit());
                            success = process.ExitCode == 0;
                            if (!success)
                                status.Text = TextFor("Die Installation wurde beendet, bevor sie abgeschlossen war.",
                                    "Setup exited before completing the installation.");
                        }
                    }
                }
            }
            catch (Exception error)
            {
                if (!closing) status.Text = DescribeError(error);
            }
            finally
            {
                installing = false;
                if (installer != null)
                {
                    try { File.Delete(installer); }
                    catch (IOException) { }
                    catch (UnauthorizedAccessException) { }
                }
                if (directory != null)
                {
                    try { Directory.Delete(directory); }
                    catch (IOException) { }
                    catch (UnauthorizedAccessException) { }
                }
                operation.Dispose();
                operation = null;
            }

            if (success || closing)
            {
                Close();
                return;
            }
            progress.Style = ProgressBarStyle.Continuous;
            progress.Value = 0;
            retry.Visible = true;
            cancel.Enabled = true;
            cancel.Text = TextFor("Schließen", "Close");
        }

        private string DescribeError(Exception error)
        {
            if (error is InvalidDataException || error is CryptographicException)
                return TextFor("Der Download konnte nicht sicher geprüft werden. Versuche es später erneut.",
                    "The download could not be verified. Please try again later.");
            if (error is HttpRequestException || error is OperationCanceledException)
                return TextFor("Die neueste Version konnte nicht geladen werden. Prüfe deine Internetverbindung und versuche es erneut.",
                    "The latest version could not be downloaded. Check your internet connection and try again.");
            return TextFor("Das Setup konnte nicht abgeschlossen werden. Prüfe, ob auf deinem PC genug Speicherplatz frei ist, und versuche es erneut.",
                "Setup could not be completed. Check available disk space and try again.");
        }
    }
}
