using System;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Security.Cryptography;
using System.Threading;
using System.Threading.Tasks;

namespace CarrotClientLauncher.Setup
{
    internal static class BootstrapFixture
    {
        private sealed class ReleaseHandler : HttpMessageHandler
        {
            private readonly string root;
            internal string Current = "0.0.8";
            internal string SignatureVersion;
            internal string DownloadPath;
            internal bool RedirectElsewhere;

            internal ReleaseHandler(string root) { this.root = root; }

            protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellation)
            {
                string path = request.RequestUri.AbsolutePath;
                if (request.Headers.Authorization != null || request.Headers.Contains("Cookie"))
                    throw new Exception("Release requests must be anonymous.");

                HttpResponseMessage response;
                if (RedirectElsewhere)
                {
                    response = new HttpResponseMessage(HttpStatusCode.Redirect);
                    response.Headers.Location = new Uri("https://example.invalid/release");
                }
                else if (path.EndsWith("/latest/download/latest.json", StringComparison.Ordinal))
                    response = Reply(Current + ".json");
                else if (path.EndsWith("/latest/download/latest.json.sig", StringComparison.Ordinal))
                    response = Reply((SignatureVersion ?? Current) + ".sig");
                else if (path.EndsWith("/" + ReleaseManifest.InstallerName, StringComparison.Ordinal))
                {
                    DownloadPath = path;
                    response = Reply("payload");
                }
                else
                    throw new Exception("Unexpected release URL: " + path);
                return Task.FromResult(response);
            }

            private HttpResponseMessage Reply(string file)
            {
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new ByteArrayContent(File.ReadAllBytes(Path.Combine(root, file)))
                };
            }
        }

        private static int Main(string[] args)
        {
            try
            {
                VerifyAsync(args[0]).GetAwaiter().GetResult();
                Console.WriteLine("Signed manifest, stable latest lookup, installer checksum and redirect checks passed.");
                return 0;
            }
            catch (Exception error)
            {
                // Return the failure to the test process without Windows Error Reporting.
                Console.Error.WriteLine(error);
                return 1;
            }
        }

        private static async Task VerifyAsync(string root)
        {
            var handler = new ReleaseHandler(root);
            var key = new RSAParameters
            {
                Modulus = Convert.FromBase64String(File.ReadAllText(Path.Combine(root, "modulus"))),
                Exponent = Convert.FromBase64String(File.ReadAllText(Path.Combine(root, "exponent")))
            };
            using (var source = new ReleaseSource(key, handler))
            {
                var first = await source.GetLatestAsync(CancellationToken.None);
                Ensure(first.Version == "0.0.8", "Incorrect initial version.");
                handler.Current = "0.0.9";
                var latest = await source.GetLatestAsync(CancellationToken.None);
                Ensure(latest.Version == "0.0.9", "Changing latest was not detected by the same bootstrap.");
                Console.WriteLine("Both signed versions resolved.");
                var target = Path.Combine(root, "verified");
                await source.DownloadAsync(latest, target, null, CancellationToken.None);
                Ensure(handler.DownloadPath.EndsWith("/releases/download/v0.0.9/" + ReleaseManifest.InstallerName),
                    "The installer request must stay pinned to the checked version.");
                using (var verified = File.OpenRead(target)) latest.VerifyInstaller(verified);

                var altered = File.ReadAllBytes(target);
                altered[0] ^= 1;
                using (var input = new MemoryStream(altered)) Reject(() => latest.VerifyInstaller(input));
                using (var truncated = new MemoryStream(new byte[1])) Reject(() => latest.VerifyInstaller(truncated));
                Console.WriteLine("Installer verified. Altered and truncated payloads rejected.");

                handler.SignatureVersion = "0.0.8";
                await RejectAsync(() => source.GetLatestAsync(CancellationToken.None));
                Ensure(handler.DownloadPath.EndsWith("/releases/download/v0.0.9/" + ReleaseManifest.InstallerName),
                    "Invalid metadata triggered a payload request.");

                handler.SignatureVersion = null;
                handler.Current = "invalid";
                await RejectAsync(() => source.GetLatestAsync(CancellationToken.None));
                handler.RedirectElsewhere = true;
                await RejectAsync(() => source.GetLatestAsync(CancellationToken.None));
            }
        }

        private static void Reject(Action action)
        {
            try { action(); }
            catch (InvalidDataException) { return; }
            throw new Exception("Expected invalid update data to be rejected.");
        }

        private static async Task RejectAsync(Func<Task> action)
        {
            try { await action(); }
            catch (InvalidDataException) { return; }
            throw new Exception("Expected invalid update data to be rejected.");
        }

        private static void Ensure(bool condition, string message)
        {
            if (!condition) throw new Exception(message);
        }
    }
}
