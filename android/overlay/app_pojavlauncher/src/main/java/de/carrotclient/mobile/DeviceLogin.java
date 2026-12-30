package de.carrotclient.mobile;

import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

import net.kdt.pojavlaunch.R;

import org.json.JSONObject;

import java.io.IOException;

/**
 * One running device code sign-in. It lives outside the fragment, because the user leaves the app
 * for the browser and the screen may be rebuilt before Microsoft confirms.
 */
final class DeviceLogin {
    interface Listener { void onLoginChanged(DeviceLogin login); }

    private static DeviceLogin sCurrent;
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    private volatile boolean mCancelled;
    private Listener mListener;

    // Only touched on the main thread
    String code;
    Uri page;
    String refreshToken;
    int status = R.string.carrot_login_loading;
    boolean failed;

    /** Returns the running sign-in, or starts one. Call on the main thread. */
    static DeviceLogin current() {
        if (sCurrent == null) {
            sCurrent = new DeviceLogin();
            new Thread(sCurrent::run, "CarrotDeviceLogin").start();
        }
        return sCurrent;
    }

    static void clear() {
        if (sCurrent != null) sCurrent.mCancelled = true;
        sCurrent = null;
    }

    void listen(Listener listener) {
        mListener = listener;
        if (listener != null) listener.onLoginChanged(this);
    }

    private void update(Runnable change) {
        MAIN.post(() -> {
            if (mCancelled) return;
            change.run();
            if (mListener != null) mListener.onLoginChanged(this);
        });
    }

    private void fail(int message) {
        update(() -> { failed = true; status = message; });
    }

    private void run() {
        try {
            CarrotHttp.Response response = CarrotHttp.postForm(CarrotAccount.OAUTH + "devicecode",
                    "client_id", CarrotAccount.CLIENT_ID, "scope", CarrotAccount.SCOPE);
            JSONObject device = response.body;
            Uri page = Uri.parse(device.optString("verification_uri"));
            String deviceCode = device.optString("device_code"), userCode = device.optString("user_code");
            if (!response.ok() || !isMicrosoft(page) || deviceCode.isEmpty() || userCode.isEmpty()) {
                fail(R.string.carrot_login_network);
                return;
            }
            update(() -> { code = userCode; this.page = page; status = R.string.carrot_login_waiting; });
            poll(deviceCode, device.optLong("expires_in", 900), Math.max(5, device.optLong("interval", 5)));
        } catch (IOException e) {
            fail(R.string.carrot_login_network);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    private void poll(String deviceCode, long expiresIn, long interval) throws InterruptedException {
        long end = SystemClock.elapsedRealtime() + expiresIn * 1000;
        while (!mCancelled && SystemClock.elapsedRealtime() < end) {
            Thread.sleep(interval * 1000);
            if (mCancelled) return;
            CarrotHttp.Response response;
            try {
                response = CarrotHttp.postForm(CarrotAccount.OAUTH + "token",
                        "grant_type", "urn:ietf:params:oauth:grant-type:device_code",
                        "client_id", CarrotAccount.CLIENT_ID,
                        "device_code", deviceCode);
            } catch (IOException e) {
                // Phones lose the connection while switching apps, so keep trying until the code expires.
                continue;
            }
            String token = response.body.optString("refresh_token");
            if (response.ok() && !token.isEmpty()) {
                update(() -> refreshToken = token);
                return;
            }
            switch (response.body.optString("error")) {
                case "slow_down": interval += 5; break;
                case "authorization_declined":
                case "access_denied": fail(R.string.carrot_login_declined); return;
                case "expired_token": fail(R.string.carrot_login_expired); return;
                case "authorization_pending": break;
                default:
                    // 5xx and 429 are temporary, everything else will not get better by waiting.
                    if (response.status < 500 && response.status != 429) { fail(R.string.carrot_login_network); return; }
            }
        }
        if (!mCancelled) fail(R.string.carrot_login_expired);
    }

    private static boolean isMicrosoft(Uri uri) {
        String host = uri.getHost();
        return "https".equals(uri.getScheme()) && host != null
                && (host.equals("microsoft.com") || host.equals("www.microsoft.com") || host.equals("login.microsoftonline.com"));
    }
}
