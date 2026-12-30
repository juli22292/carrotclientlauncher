package de.carrotclient.mod.compat;

import net.minecraft.client.Minecraft;

/** Minecraft 1.20.2 and newer: F3 has its own overlay. */
public final class DebugHud {
    private DebugHud() {}

    public static boolean shown(Minecraft client) {
        return client.getDebugOverlay().showDebugScreen();
    }
}
