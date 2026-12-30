package de.carrotclient.mod.compat;

import net.minecraft.client.Minecraft;

/** Minecraft 1.19.3 and newer. */
public final class Fps {
    private Fps() {}

    public static String current(Minecraft client) {
        return String.valueOf(client.getFps());
    }
}
