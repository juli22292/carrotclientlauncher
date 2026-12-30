package de.carrotclient.mod.compat;

import java.util.function.Consumer;
import net.fabricmc.fabric.api.client.rendering.v1.HudRenderCallback;

/** Minecraft 1.16 to 1.21.11: Fabric calls HudRenderCallback after the vanilla HUD. */
public final class HudHook {
    private HudHook() {}

    public static void register(Consumer<Draw> renderer) {
        HudRenderCallback.EVENT.register((context, delta) -> renderer.accept(new Draw(context)));
    }
}
