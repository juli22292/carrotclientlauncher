package de.carrotclient.mod.compat;

import java.util.function.Consumer;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.minecraft.resources.Identifier;

/** Minecraft 26.1 to 26.3: HUD parts are registered as elements. */
public final class HudHook {
    private HudHook() {}

    public static void register(Consumer<Draw> renderer) {
        HudElementRegistry.addLast(Identifier.fromNamespaceAndPath("carrotclient", "hud"), (context, delta) -> renderer.accept(new Draw(context)));
    }
}
