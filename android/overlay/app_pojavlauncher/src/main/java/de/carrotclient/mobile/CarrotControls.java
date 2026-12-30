package de.carrotclient.mobile;

import net.kdt.pojavlaunch.customcontrols.ControlData;

import java.io.File;

/** The touch buttons "Carrot" and "Zoom" only have a purpose when the CarrotClient mod is in the profile. */
public final class CarrotControls {
    private static boolean sModInstalled;

    private CarrotControls() {}

    /** Call before the touch controls of a game are loaded. */
    public static void update(File gameDir) {
        String[] mods = new File(gameDir, "mods").list((dir, name) -> name.startsWith("carrotclient-mod-") && name.endsWith(".jar"));
        sModInstalled = mods != null && mods.length > 0;
    }

    public static boolean isUsable(ControlData button) {
        return sModInstalled || !("Carrot".equals(button.name) || "Zoom".equals(button.name));
    }
}
