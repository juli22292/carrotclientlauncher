package de.carrotclient.mobile;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

/** Small HTTPS helpers. Nothing in here writes request or response bodies to the log. */
public final class CarrotHttp {
    private static final int TIMEOUT = 20000;
    private static final String USER_AGENT = "CarrotClientMobile";

    private CarrotHttp() {}

    public static final class Response {
        public final int status;
        public final JSONObject body;

        Response(int status, JSONObject body) {
            this.status = status;
            this.body = body;
        }

        public boolean ok() { return status >= 200 && status < 300; }
    }

    private static HttpURLConnection open(String url) throws IOException {
        if (!url.startsWith("https://")) throw new IOException("Only HTTPS is allowed");
        HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
        connection.setConnectTimeout(TIMEOUT);
        connection.setReadTimeout(TIMEOUT);
        connection.setUseCaches(false);
        connection.setRequestProperty("User-Agent", USER_AGENT);
        return connection;
    }

    private static String read(InputStream stream) throws IOException {
        if (stream == null) return "";
        try (InputStream in = stream) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            int count;
            while ((count = in.read(buffer)) != -1) out.write(buffer, 0, count);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    /** Sends key1, value1, key2, value2 ... as a form and reads the JSON answer, also for error codes. */
    public static Response postForm(String url, String... pairs) throws IOException {
        StringBuilder form = new StringBuilder();
        for (int i = 0; i < pairs.length; i += 2) {
            if (form.length() > 0) form.append('&');
            form.append(URLEncoder.encode(pairs[i], "UTF-8")).append('=').append(URLEncoder.encode(pairs[i + 1], "UTF-8"));
        }
        HttpURLConnection connection = open(url);
        try {
            connection.setRequestMethod("POST");
            connection.setInstanceFollowRedirects(false);
            connection.setDoOutput(true);
            connection.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
            connection.setRequestProperty("Accept", "application/json");
            try (OutputStream out = connection.getOutputStream()) {
                out.write(form.toString().getBytes(StandardCharsets.UTF_8));
            }
            int status = connection.getResponseCode();
            String text = read(status >= 400 ? connection.getErrorStream() : connection.getInputStream());
            JSONObject body;
            try { body = new JSONObject(text); } catch (JSONException e) { body = new JSONObject(); }
            return new Response(status, body);
        } finally {
            connection.disconnect();
        }
    }

    public static String get(String url) throws IOException {
        HttpURLConnection connection = open(url);
        try {
            if (connection.getResponseCode() != 200) throw new IOException("HTTP " + connection.getResponseCode() + " for " + url);
            return read(connection.getInputStream());
        } finally {
            connection.disconnect();
        }
    }

    /** Downloads to a temporary file first and only keeps it when the SHA-512 matches. */
    public static void download(String url, File target, String sha512) throws IOException {
        File temporary = new File(target.getPath() + ".tmp");
        HttpURLConnection connection = open(url);
        try {
            if (connection.getResponseCode() != 200) throw new IOException("HTTP " + connection.getResponseCode() + " for " + url);
            MessageDigest digest = MessageDigest.getInstance("SHA-512");
            try (InputStream in = connection.getInputStream(); OutputStream out = new FileOutputStream(temporary)) {
                byte[] buffer = new byte[65536];
                int count;
                while ((count = in.read(buffer)) != -1) {
                    digest.update(buffer, 0, count);
                    out.write(buffer, 0, count);
                }
            }
            StringBuilder actual = new StringBuilder();
            for (byte b : digest.digest()) actual.append(String.format("%02x", b));
            if (!actual.toString().equalsIgnoreCase(sha512)) throw new IOException("Checksum mismatch for " + target.getName());
            if (target.exists() && !target.delete()) throw new IOException("Cannot replace " + target.getName());
            if (!temporary.renameTo(target)) throw new IOException("Cannot save " + target.getName());
        } catch (NoSuchAlgorithmException e) {
            throw new IOException(e);
        } finally {
            temporary.delete();
            connection.disconnect();
        }
    }
}
