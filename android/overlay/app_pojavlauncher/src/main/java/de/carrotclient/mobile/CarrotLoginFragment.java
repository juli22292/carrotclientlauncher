package de.carrotclient.mobile;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.Button;
import android.widget.TextView;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.fragment.app.Fragment;

import net.kdt.pojavlaunch.R;
import net.kdt.pojavlaunch.Tools;
import net.kdt.pojavlaunch.extra.ExtraConstants;
import net.kdt.pojavlaunch.extra.ExtraCore;

/** Shows the Microsoft device code. The password is only ever typed into the browser, never into this app. */
public class CarrotLoginFragment extends Fragment {
    public static final String TAG = "CARROT_LOGIN_FRAGMENT";
    private TextView mCode, mStatus;
    private Button mOpen;
    private DeviceLogin mLogin;

    public CarrotLoginFragment() {
        super(R.layout.fragment_microsoft_login);
    }

    @Override
    public void onViewCreated(@NonNull View view, @Nullable Bundle savedInstanceState) {
        mCode = view.findViewById(R.id.carrot_login_code);
        mStatus = view.findViewById(R.id.carrot_login_status);
        mOpen = view.findViewById(R.id.carrot_login_open);
        mOpen.setOnClickListener(v -> onOpen());
    }

    @Override
    public void onStart() {
        super.onStart();
        attach();
    }

    @Override
    public void onStop() {
        mLogin.listen(null);
        super.onStop();
    }

    @Override
    public void onDestroy() {
        // Leaving with the back button ends the sign-in, a rotation or the browser does not.
        if (isRemoving()) DeviceLogin.clear();
        super.onDestroy();
    }

    private void attach() {
        mLogin = DeviceLogin.current();
        mLogin.listen(this::show);
    }

    private void onOpen() {
        if (mLogin.failed) {
            mLogin.listen(null);
            DeviceLogin.clear();
            attach();
            return;
        }
        if (mLogin.code == null) return;
        ClipboardManager clipboard = (ClipboardManager) requireContext().getSystemService(Context.CLIPBOARD_SERVICE);
        clipboard.setPrimaryClip(ClipData.newPlainText("code", mLogin.code));
        Toast.makeText(requireContext(), R.string.carrot_login_copied, Toast.LENGTH_SHORT).show();
        Tools.openURL(requireActivity(), mLogin.page.toString());
    }

    private void show(DeviceLogin login) {
        mCode.setText(login.failed || login.code == null ? "––––" : login.code);
        mStatus.setText(login.status);
        mOpen.setText(login.failed ? R.string.carrot_login_retry : R.string.carrot_login_open);
        mOpen.setEnabled(login.failed || login.code != null);
        if (login.refreshToken == null) return;
        // The account spinner exchanges the token for a Minecraft session.
        Uri result = new Uri.Builder().scheme("carrotclient").authority("login")
                .appendQueryParameter("code", login.refreshToken).build();
        login.listen(null);
        DeviceLogin.clear();
        ExtraCore.setValue(ExtraConstants.MICROSOFT_LOGIN_TODO, result);
        Tools.backToMainMenu(requireActivity());
    }
}
