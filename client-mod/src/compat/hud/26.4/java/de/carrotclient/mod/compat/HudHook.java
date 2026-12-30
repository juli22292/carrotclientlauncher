package de.carrotclient.mod.compat;

import java.util.function.Consumer;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.minecraft.resources.Identifier;

/** Minecraft 26.4 and newer: HUD elements get no frame time. */
public final class HudHook {
    private HudHook() {}

    public static void register(Consumer<Draw> renderer) {
        HudElementRegistry.addLast(Identifier.fromNamespaceAndPath("carrotclient", "hud"), context -> renderer.accept(new Draw(context)));
    }
}
