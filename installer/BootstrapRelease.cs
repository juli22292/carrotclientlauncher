using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace CarrotClientLauncher.Setup
{
    internal sealed class ReleaseManifest
    {
        private const long MaximumInstallerSize = 512L * 1024 * 1024;
        internal const string InstallerName = "carrotclientlaunchersetup.exe";
        private static readonly Regex StableVersion = new Regex(
            @"\A(?:0|[1-9][0-9]{0,7})\.(?:0|[1-9][0-9]{0,7})\.(?:0|[1-9][0-9]{0,7})\z",
            RegexOptions.CultureInvariant);

        internal string Version { get; private set; }
        internal long Size { get; private set; }
        private byte[] InstallerHash { get; set; }

        internal static ReleaseManifest Verify(byte[] manifest, string signatureText, RSAParameters publicKey)
        {
            byte[] signature;
            try { signature = Convert.FromBase64String(signatureText.Trim()); }
            catch (FormatException error) { throw new InvalidDataException("Invalid release signature.", error); }

            using (var rsa = new RSACryptoServiceProvider(new CspParameters(24)))
            {
                rsa.PersistKeyInCsp = false;
                rsa.ImportParameters(publicKey);
                if (signature.Length != rsa.KeySize / 8 || !rsa.VerifyData(manifest, "SHA256", signature))
                    throw new InvalidDataException("Invalid release signature.");
            }

            try
            {
                var json = new UTF8Encoding(false, true).GetString(manifest);
                var serializer = new JavaScriptSerializer { MaxJsonLength = 32768, RecursionLimit = 12 };
                var root = serializer.DeserializeObject(json) as Dictionary<string, object>;
                if (root == null || !root.ContainsKey("version") || !root.ContainsKey("installer"))
                    throw new InvalidDataException("Invalid release metadata.");

                var version = root["version"] as string;
                var installer = root["installer"] as Dictionary<string, object>;
                object sizeValue, nameValue, hashValue;
                if (version == null || !StableVersion.IsMatch(version) || installer == null ||
                    !installer.TryGetValue("name", out nameValue) || (nameValue as string) != InstallerName ||
                    !installer.TryGetValue("size", out sizeValue) ||
                    !installer.TryGetValue("sha512", out hashValue) || !(hashValue is string))
                    throw new InvalidDataException("Invalid installer metadata.");

                if (!(sizeValue is int) && !(sizeValue is long))
                    throw new InvalidDataException("Invalid installer size.");
                var size = Convert.ToInt64(sizeValue, CultureInfo.InvariantCulture);
                var hash = Convert.FromBase64String((string)hashValue);
                if (size <= 0 || size > MaximumInstallerSize || hash.Length != 64)
                    throw new InvalidDataException("Invalid installer size or checksum.");

                return new ReleaseManifest { Version = version, Size = size, InstallerHash = hash };
            }
            catch (ArgumentException error) { throw new InvalidDataException("Invalid release metadata.", error); }
            catch (FormatException error) { throw new InvalidDataException("Invalid release checksum.", error); }
            catch (InvalidOperationException error) { throw new InvalidDataException("Invalid release metadata.", error); }
        }

        internal void VerifyInstaller(Stream installer)
        {
            if (installer.Length != Size) throw new InvalidDataException("Incomplete installer.");
            using (var sha = SHA512.Create())
                if (!sha.ComputeHash(installer).SequenceEqual(InstallerHash))
                    throw new InvalidDataException("Invalid installer checksum.");
        }
    }

    internal sealed class ReleaseSource : IDisposable
    {
        private const string Repository = "https://github.com/juli22292/carrotclientlauncher-downloads";
        private const int MetadataLimit = 32768;
        private const int SignatureLimit = 2048;
        private readonly HttpClient client;
        private readonly RSAParameters publicKey;

        internal ReleaseSource(RSAParameters publicKey)
            : this(publicKey, new HttpClientHandler
            {
                AllowAutoRedirect = false,
                UseCookies = false,
                UseDefaultCredentials = false
            }) { }

        internal ReleaseSource(RSAParameters publicKey, HttpMessageHandler handler)
        {
            this.publicKey = publicKey;
            client = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(45) };
            client.DefaultRequestHeaders.UserAgent.ParseAdd("CarrotClientLauncher-Setup");
            client.DefaultRequestHeaders.CacheControl = new System.Net.Http.Headers.CacheControlHeaderValue
            {
                NoCache = true
            };
        }

        internal async Task<ReleaseManifest> GetLatestAsync(CancellationToken cancellation)
        {
            const string latest = Repository + "/releases/latest/download/";
            // These are separate release assets. If the latest tag changes during
            // the requests, read both again before considering an installer.
            for (int attempt = 0; ; attempt++)
            {
                byte[] manifest = await ReadBytesAsync(new Uri(latest + "latest.json"), MetadataLimit, cancellation).ConfigureAwait(false);
                byte[] signature = await ReadBytesAsync(new Uri(latest + "latest.json.sig"), SignatureLimit, cancellation).ConfigureAwait(false);
                try { return ReleaseManifest.Verify(manifest, Encoding.ASCII.GetString(signature), publicKey); }
                catch (InvalidDataException)
                {
                    if (attempt >= 1) throw;
                }
                await Task.Delay(350, cancellation).ConfigureAwait(false);
            }
        }

        internal async Task DownloadAsync(
            ReleaseManifest release, string destination, IProgress<int> progress, CancellationToken cancellation)
        {
            var uri = new Uri(Repository + "/releases/download/v" + release.Version + "/" + ReleaseManifest.InstallerName);
            using (var output = new FileStream(destination, FileMode.CreateNew, FileAccess.Write, FileShare.None, 65536, true))
                await CopyAsync(uri, output, release.Size, progress, cancellation).ConfigureAwait(false);
        }

        private async Task<byte[]> ReadBytesAsync(Uri uri, int maximum, CancellationToken cancellation)
        {
            using (var output = new MemoryStream())
            {
                await CopyAsync(uri, output, maximum, null, cancellation).ConfigureAwait(false);
                return output.ToArray();
            }
        }

        private async Task CopyAsync(
            Uri uri, Stream output, long maximum, IProgress<int> progress, CancellationToken cancellation)
        {
            using (var response = await OpenAsync(uri, cancellation).ConfigureAwait(false))
            {
                if (response.Content.Headers.ContentLength > maximum)
                    throw new InvalidDataException("The update asset is too large.");

                using (var input = await response.Content.ReadAsStreamAsync().ConfigureAwait(false))
                using (cancellation.Register(() => input.Dispose()))
                {
                    var buffer = new byte[65536];
                    long total = 0;
                    int previousPercent = -1;
                    while (true)
                    {
                        cancellation.ThrowIfCancellationRequested();
                        int count = await input.ReadAsync(buffer, 0, buffer.Length, cancellation).ConfigureAwait(false);
                        if (count == 0) break;
                        total += count;
                        if (total > maximum) throw new InvalidDataException("The update asset is too large.");
                        await output.WriteAsync(buffer, 0, count, cancellation).ConfigureAwait(false);
                        if (progress != null)
                        {
                            int percent = (int)(100 * total / maximum);
                            if (percent != previousPercent) progress.Report(percent);
                            previousPercent = percent;
                        }
                    }
                }
            }
        }

        private async Task<HttpResponseMessage> OpenAsync(Uri uri, CancellationToken cancellation)
        {
            for (int redirects = 0; redirects < 5; redirects++)
            {
                if (uri.Scheme != "https" || uri.Port != 443 || uri.UserInfo.Length != 0 ||
                    (uri.Host != "github.com" && uri.Host != "release-assets.githubusercontent.com" &&
                     uri.Host != "objects.githubusercontent.com"))
                    throw new InvalidDataException("Unexpected release download address.");

                var response = await client.GetAsync(uri, HttpCompletionOption.ResponseHeadersRead, cancellation).ConfigureAwait(false);
                if ((int)response.StatusCode >= 300 && (int)response.StatusCode < 400)
                {
                    using (response)
                    {
                        Uri redirect = response.Headers.Location;
                        if (redirect == null) throw new InvalidDataException("Missing release redirect.");
                        uri = redirect.IsAbsoluteUri ? redirect : new Uri(uri, redirect);
                        continue;
                    }
                }
                if (!response.IsSuccessStatusCode)
                {
                    using (response) response.EnsureSuccessStatusCode();
                }
                return response;
            }
            throw new InvalidDataException("Too many release redirects.");
        }

        public void Dispose()
        {
            client.Dispose();
        }
    }
}
