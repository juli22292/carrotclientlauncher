package de.carrotclient.mod;

import de.carrotclient.mod.compat.Gamma;

/** Raises the brightness beyond the vanilla slider while Fullbright is on. */
public final class Fullbright {
    private static final double BRIGHT = 16.0;
    private static Double original;

    private Fullbright() {}

    public static void apply() {
        if (Feature.FULLBRIGHT.enabled()) {
            if (original == null) original = Math.min(1.0, Gamma.get());
            Gamma.set(BRIGHT);
        } else if (original != null) {
            Gamma.set(original);
            original = null;
        }
    }

    /** Called before options.txt is written so the file keeps a valid vanilla brightness. */
    public static void beforeSave() {
        if (original != null) Gamma.set(original);
    }

    public static void afterSave() {
        if (original != null) Gamma.set(BRIGHT);
    }
}
