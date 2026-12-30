package de.carrotclient.mod.compat;

import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.Screen;

/** Minecraft 1.16 to 26.1.2. */
public final class Screens {
    private Screens() {}

    public static Screen current(Minecraft client) {
        return client.screen;
    }

    public static void open(Minecraft client, Screen screen) {
        client.setScreen(screen);
    }

    public static boolean hudHidden(Minecraft client) {
        return client.options.hideGui;
    }
}
