package de.carrotclient.mod.compat;

import net.minecraft.client.Minecraft;

/** Minecraft 1.16 to 1.18.2: brightness is a plain number. */
public final class Gamma {
    private Gamma() {}

    public static double get() {
        return Minecraft.getInstance().options.gamma;
    }

    public static void set(double value) {
        Minecraft.getInstance().options.gamma = value;
    }
}
