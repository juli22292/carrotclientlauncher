package de.carrotclient.mobile;

import android.content.res.AssetManager;

import org.apache.commons.io.IOUtils;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/** The CarrotClient jars packed into the app: assets/carrotclient, copied from client-mod/dist. */
final class CarrotMod {
    static final String FOLDER = "carrotclient";

    final String minecraft;
    final String file;

    private CarrotMod(String minecraft, String file) {
        this.minecraft = minecraft;
        this.file = file;
    }

    /** All included versions, newest first. Empty when the app was built without the mod. */
    static List<CarrotMod> list(AssetManager assets) {
        List<CarrotMod> mods = new ArrayList<>();
        try (InputStream in = assets.open(FOLDER + "/mod-info.json")) {
            JSONArray builds = new JSONObject(IOUtils.toString(in, StandardCharsets.UTF_8)).getJSONArray("builds");
            for (int i = builds.length() - 1; i >= 0; i--) {
                JSONObject build = builds.getJSONObject(i);
                if (!build.optString("loader", "fabric").equals("fabric")) continue;
                mods.add(new CarrotMod(build.getString("minecraft"), build.getString("file")));
            }
        } catch (IOException | JSONException e) {
            mods.clear();
        }
        return mods;
    }

    @Override
    public String toString() { return minecraft; }
}
