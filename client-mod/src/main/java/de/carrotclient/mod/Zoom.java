package de.carrotclient.mod;

import de.carrotclient.mod.compat.Screens;
import net.minecraft.client.Minecraft;

/** Hold-to-zoom with an adjustable strength. */
public final class Zoom {
    private static boolean active;
    private static boolean smoothBefore;
    private static double factor = 4.0;

    private Zoom() {}

    public static boolean active() { return active && Feature.ZOOM.enabled(); }

    public static void update(boolean pressed, Minecraft client) {
        boolean wanted = pressed && Feature.ZOOM.enabled() && Screens.current(client) == null;
        if (wanted == active) return;
        active = wanted;
        if (active) {
            smoothBefore = client.options.smoothCamera;
            client.options.smoothCamera = true;
            factor = 4.0;
        } else {
            client.options.smoothCamera = smoothBefore;
        }
    }

    public static double apply(double fov) { return fov / factor; }

    public static void scroll(double amount) {
        factor = Math.max(1.5, Math.min(40.0, factor * (amount > 0 ? 1.25 : 0.8)));
    }
}
