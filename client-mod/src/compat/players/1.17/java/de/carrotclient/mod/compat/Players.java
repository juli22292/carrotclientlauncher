package de.carrotclient.mod.compat;

import net.minecraft.client.player.LocalPlayer;
import net.minecraft.network.chat.Component;

/** Minecraft 1.17 to 1.21.11. */
public final class Players {
    private Players() {}

    public static boolean mayFly(LocalPlayer player) {
        return player.getAbilities().mayfly;
    }

    /** Shows a short text above the hotbar. */
    public static void overlay(LocalPlayer player, Component text) {
        player.displayClientMessage(text, true);
    }
}
