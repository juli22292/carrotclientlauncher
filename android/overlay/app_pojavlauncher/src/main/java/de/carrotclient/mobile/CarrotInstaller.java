package de.carrotclient.mobile;

import android.content.Context;
import android.content.res.AssetManager;

import com.kdt.mcgui.ProgressLayout;

import net.kdt.pojavlaunch.R;
import net.kdt.pojavlaunch.Tools;
import net.kdt.pojavlaunch.modloaders.FabricVersion;
import net.kdt.pojavlaunch.modloaders.FabriclikeUtils;
import net.kdt.pojavlaunch.prefs.LauncherPreferences;
import net.kdt.pojavlaunch.progresskeeper.ProgressKeeper;
import net.kdt.pojavlaunch.utils.FileUtils;
import net.kdt.pojavlaunch.value.launcherprofiles.LauncherProfiles;
import net.kdt.pojavlaunch.value.launcherprofiles.MinecraftProfile;

import org.apache.commons.io.IOUtils;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URLEncoder;
import java.util.Locale;
import java.util.Map;

/** Installs Fabric, Fabric API and the CarrotClient mod into a profile of its own. */
final class CarrotInstaller {
    private static final String FABRIC_API = "P7dR8mSH";
    private static final String APPLESKIN = "EsAfCjCV";

    private final AssetManager mAssets;
    private final CarrotMod mMod;
    private final boolean mAppleSkin;

    CarrotInstaller(Context context, CarrotMod mod, boolean appleSkin) {
        mAssets = context.getApplicationContext().getAssets();
        mMod = mod;
        mAppleSkin = appleSkin;
    }

    /** Blocking, call from a worker thread. @return the key of the profile */
    String install() throws IOException {
        try {
            String gameDir = "./custom_instances/carrotclient-" + mMod.minecraft;
            File root = new File(Tools.DIR_GAME_HOME, gameDir);
            File mods = new File(root, "mods");
            FileUtils.ensureDirectory(mods);

            step(10, "Fabric");
            String versionId = installFabric();
            step(40, "Fabric API");
            installProject(FABRIC_API, "fabric-api", mods, true);
            if (mAppleSkin) {
                step(65, "AppleSkin");
                // Not every Minecraft version has an AppleSkin release, the profile works without it.
                installProject(APPLESKIN, "appleskin", mods, false);
            }
            step(85, "CarrotClient");
            copyMod(mods);
            writeOptions(new File(root, "options.txt"));
            return saveProfile(gameDir, versionId);
        } catch (JSONException e) {
            throw new IOException(e);
        } finally {
            ProgressLayout.clearProgress(ProgressLayout.INSTALL_MODPACK);
        }
    }

    private static void step(int percent, String name) {
        ProgressKeeper.submitProgress(ProgressLayout.INSTALL_MODPACK, percent, R.string.carrot_setup_progress, name);
    }

    private String installFabric() throws IOException, JSONException {
        FabricVersion[] loaders = FabriclikeUtils.FABRIC_UTILS.downloadLoaderVersions(mMod.minecraft);
        String loader = null;
        if (loaders != null) for (FabricVersion version : loaders) if (version.stable) { loader = version.version; break; }
        if (loader == null) throw new IOException("Fabric has no loader for Minecraft " + mMod.minecraft);
        String json = CarrotHttp.get(FabriclikeUtils.FABRIC_UTILS.createJsonDownloadUrl(mMod.minecraft, loader));
        String id = new JSONObject(json).getString("id");
        if (!id.matches("[\\w.+-]+")) throw new IOException("Unexpected Fabric version " + id);
        File directory = new File(Tools.DIR_HOME_VERSION, id);
        FileUtils.ensureDirectory(directory);
        Tools.write(new File(directory, id + ".json").getAbsolutePath(), json);
        return id;
    }

    private void installProject(String project, String prefix, File mods, boolean required) throws IOException, JSONException {
        String url = "https://api.modrinth.com/v2/project/" + project + "/version?loaders="
                + URLEncoder.encode("[\"fabric\"]", "UTF-8") + "&game_versions="
                + URLEncoder.encode("[\"" + mMod.minecraft + "\"]", "UTF-8");
        JSONArray versions = new JSONArray(CarrotHttp.get(url));
        JSONObject chosen = null;
        for (int i = 0; i < versions.length(); i++) {
            JSONObject version = versions.getJSONObject(i);
            if (chosen == null) chosen = version;
            if (version.optString("version_type").equals("release")) { chosen = version; break; }
        }
        if (chosen == null) {
            if (required) throw new IOException("Modrinth has no " + prefix + " for Minecraft " + mMod.minecraft);
            return;
        }
        JSONArray files = chosen.getJSONArray("files");
        JSONObject file = files.getJSONObject(0);
        for (int i = 0; i < files.length(); i++) if (files.getJSONObject(i).optBoolean("primary")) file = files.getJSONObject(i);
        File target = new File(mods, prefix + "-carrot.jar");
        CarrotHttp.download(file.getString("url"), target, file.getJSONObject("hashes").getString("sha512"));
    }

    private void copyMod(File mods) throws IOException {
        File[] old = mods.listFiles((dir, name) -> name.startsWith("carrotclient-mod-"));
        if (old != null) for (File file : old) if (!file.delete()) throw new IOException("Cannot replace " + file.getName());
        try (InputStream in = mAssets.open(CarrotMod.FOLDER + "/" + mMod.file);
             OutputStream out = new FileOutputStream(new File(mods, mMod.file))) {
            IOUtils.copy(in, out);
        }
    }

    /** Minecraft's own defaults are made for PCs. Only written for a new profile. */
    private static void writeOptions(File options) throws IOException {
        if (options.exists()) return;
        String language = Locale.getDefault().getLanguage().equals("de") ? "de_de" : "en_us";
        Tools.write(options.getAbsolutePath(), "lang:" + language + "\nrenderDistance:6\nsimulationDistance:5\nmaxFps:60\n");
    }

    private String saveProfile(String gameDir, String versionId) {
        LauncherProfiles.load();
        String key = null;
        for (Map.Entry<String, MinecraftProfile> entry : LauncherProfiles.mainProfileJson.profiles.entrySet()) {
            if (gameDir.equals(entry.getValue().gameDir)) key = entry.getKey();
        }
        MinecraftProfile profile;
        if (key != null) {
            profile = LauncherProfiles.mainProfileJson.profiles.get(key);
        } else {
            key = LauncherProfiles.getFreeProfileKey();
            profile = new MinecraftProfile();
            profile.name = "CarrotClient " + mMod.minecraft;
            profile.gameDir = gameDir;
        }
        profile.lastVersionId = versionId;
        LauncherProfiles.mainProfileJson.profiles.put(key, profile);
        LauncherProfiles.write();
        LauncherPreferences.DEFAULT_PREF.edit().putString(LauncherPreferences.PREF_KEY_CURRENT_PROFILE, key).apply();
        return key;
    }
}
