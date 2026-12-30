package de.carrotclient.mobile;

import net.kdt.pojavlaunch.R;
import net.kdt.pojavlaunch.authenticator.microsoft.PresentedException;

import java.io.IOException;

/** Microsoft sign-in with the CarrotClientLauncher app, same flow as electron/core/auth.cjs on Windows. */
public final class CarrotAccount {
    // Public application identifier (electron/core/config.cjs). Public clients have no secret.
    public static final String CLIENT_ID = "2d4bee70-d128-4d81-9f2a-693b76ee6aab";
    static final String SCOPE = "XboxLive.signin offline_access";
    static final String OAUTH = "https://login.microsoftonline.com/consumers/oauth2/v2.0/";

    private CarrotAccount() {}

    /** @return {access token, refresh token} */
    public static String[] refresh(String refreshToken) throws IOException {
        CarrotHttp.Response response = CarrotHttp.postForm(OAUTH + "token",
                "client_id", CLIENT_ID,
                "grant_type", "refresh_token",
                "refresh_token", refreshToken,
                "scope", SCOPE);
        String access = response.body.optString("access_token");
        if (!response.ok() || access.isEmpty()) {
            String error = response.body.optString("error");
            if (error.equals("invalid_grant")) throw new PresentedException(R.string.carrot_login_again);
            throw new IOException("Microsoft: HTTP " + response.status + " " + error);
        }
        return new String[]{access, response.body.optString("refresh_token", refreshToken)};
    }
}
