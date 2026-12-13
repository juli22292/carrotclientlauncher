package de.carrotclient.mod;

/** Hold-to-zoom with an adjustable strength. */
public final class Zoom {
    private static boolean active;
    private static boolean smoothBefore;
    private static double factor = 4.0;

    private Zoom() {}

    public static boolean active() { return active && Feature.ZOOM.enabled(); }

    public static void update(boolean pressed, net.minecraft.client.MinecraftClient client) {
        boolean wanted = pressed && Feature.ZOOM.enabled() && client.currentScreen == null;
        if (wanted == active) return;
        active = wanted;
        if (active) {
            smoothBefore = client.options.smoothCameraEnabled;
            client.options.smoothCameraEnabled = true;
            factor = 4.0;
        } else {
            client.options.smoothCameraEnabled = smoothBefore;
        }
    }

    public static double apply(double fov) { return fov / factor; }

    public static void scroll(double amount) {
        factor = Math.max(1.5, Math.min(40.0, factor * (amount > 0 ? 1.25 : 0.8)));
    }
}
