package de.carrotclient.mod;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import net.fabricmc.loader.api.FabricLoader;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;

/** Settings of the CarrotClient mod. The launcher writes the same file into config/carrotclient.json. */
public final class CarrotConfig {
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
    private static final Path FILE = FabricLoader.getInstance().getConfigDir().resolve("carrotclient.json");
    private static CarrotConfig instance;

    public boolean fullbright = true;
    public boolean fpsDisplay = true;
    public boolean coordinates = false;
    public boolean armorHud = true;
    public boolean keystrokes = false;
    public boolean toggleSprint = false;
    public boolean zoom = true;

    public static CarrotConfig get() {
        if (instance == null) instance = load();
        return instance;
    }

    private static CarrotConfig load() {
        try {
            if (Files.exists(FILE)) {
                CarrotConfig loaded = GSON.fromJson(new String(Files.readAllBytes(FILE), StandardCharsets.UTF_8), CarrotConfig.class);
                if (loaded != null) return loaded;
            }
        } catch (Exception error) {
            CarrotClient.LOGGER.warn("CarrotClient settings could not be read, defaults are used.", error);
        }
        CarrotConfig fresh = new CarrotConfig();
        fresh.save();
        return fresh;
    }

    public void save() {
        try {
            Files.createDirectories(FILE.getParent());
            Path temporary = FILE.resolveSibling("carrotclient.json.tmp");
            Files.write(temporary, GSON.toJson(this).getBytes(StandardCharsets.UTF_8));
            Files.move(temporary, FILE, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException error) {
            CarrotClient.LOGGER.warn("CarrotClient settings could not be saved.", error);
        }
    }
}
