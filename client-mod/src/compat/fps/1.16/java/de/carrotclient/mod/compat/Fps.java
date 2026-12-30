package de.carrotclient.mod.compat;

import net.minecraft.client.Minecraft;

/** Minecraft 1.16 to 1.19.2: the frame rate is only readable from the debug text ("60 fps ..."). */
public final class Fps {
    private Fps() {}

    public static String current(Minecraft client) {
        String text = client.fpsString;
        int end = text.indexOf(' ');
        return end > 0 ? text.substring(0, end) : "0";
    }
}
