package de.carrotclient.mod.compat;

import net.minecraft.client.player.LocalPlayer;
import net.minecraft.network.chat.Component;

/** Minecraft 1.16.x. */
public final class Players {
    private Players() {}

    public static boolean mayFly(LocalPlayer player) {
        return player.abilities.mayfly;
    }

    /** Shows a short text above the hotbar. */
    public static void overlay(LocalPlayer player, Component text) {
        player.displayClientMessage(text, true);
    }
}
