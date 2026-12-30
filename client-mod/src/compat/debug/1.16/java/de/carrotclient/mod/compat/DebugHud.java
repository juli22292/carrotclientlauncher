package de.carrotclient.mod.compat;

import net.minecraft.client.Minecraft;

/** Minecraft 1.16 to 1.20.1: F3 is a game option. */
public final class DebugHud {
    private DebugHud() {}

    public static boolean shown(Minecraft client) {
        return client.options.renderDebug;
    }
}
