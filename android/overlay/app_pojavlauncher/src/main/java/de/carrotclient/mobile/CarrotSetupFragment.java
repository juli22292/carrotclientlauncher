package de.carrotclient.mobile;

import android.content.Context;
import android.os.Bundle;
import android.view.View;
import android.widget.ArrayAdapter;
import android.widget.CheckBox;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.fragment.app.Fragment;

import net.kdt.pojavlaunch.PojavApplication;
import net.kdt.pojavlaunch.R;
import net.kdt.pojavlaunch.Tools;
import net.kdt.pojavlaunch.extra.ExtraConstants;
import net.kdt.pojavlaunch.extra.ExtraCore;
import net.kdt.pojavlaunch.progresskeeper.ProgressKeeper;

import java.util.List;

public class CarrotSetupFragment extends Fragment {
    public static final String TAG = "CARROT_SETUP_FRAGMENT";

    public CarrotSetupFragment() {
        super(R.layout.fragment_carrot_setup);
    }

    @Override
    public void onViewCreated(@NonNull View view, @Nullable Bundle savedInstanceState) {
        Spinner spinner = view.findViewById(R.id.carrot_setup_version);
        CheckBox appleSkin = view.findViewById(R.id.carrot_setup_appleskin);
        View start = view.findViewById(R.id.carrot_setup_start);
        View progress = view.findViewById(R.id.carrot_setup_progress);

        List<CarrotMod> mods = CarrotMod.list(requireContext().getAssets());
        if (mods.isEmpty()) {
            ((TextView) view.findViewById(R.id.carrot_setup_text)).setText(R.string.carrot_setup_missing);
            start.setEnabled(false);
            return;
        }
        ArrayAdapter<CarrotMod> adapter = new ArrayAdapter<>(requireContext(), android.R.layout.simple_spinner_item, mods);
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        spinner.setAdapter(adapter);

        start.setOnClickListener(v -> {
            if (ProgressKeeper.hasOngoingTasks()) {
                Toast.makeText(v.getContext(), R.string.tasks_ongoing, Toast.LENGTH_LONG).show();
                return;
            }
            Context app = requireContext().getApplicationContext();
            CarrotInstaller installer = new CarrotInstaller(app, (CarrotMod) spinner.getSelectedItem(), appleSkin.isChecked());
            start.setEnabled(false);
            progress.setVisibility(View.VISIBLE);
            PojavApplication.sExecutorService.execute(() -> {
                try {
                    String key = installer.install();
                    Tools.runOnUiThread(() -> {
                        ExtraCore.setValue(ExtraConstants.REFRESH_VERSION_SPINNER, key);
                        Toast.makeText(app, R.string.carrot_setup_done, Toast.LENGTH_LONG).show();
                        // The user may have left this screen, or the app, in the meantime.
                        if (isAdded() && !isStateSaved()) getParentFragmentManager().popBackStack();
                    });
                } catch (Exception e) {
                    Tools.runOnUiThread(() -> {
                        start.setEnabled(true);
                        progress.setVisibility(View.INVISIBLE);
                        if (isAdded()) Tools.showError(requireContext(), e);
                        else Toast.makeText(app, String.valueOf(e.getMessage()), Toast.LENGTH_LONG).show();
                    });
                }
            });
        });
    }
}
