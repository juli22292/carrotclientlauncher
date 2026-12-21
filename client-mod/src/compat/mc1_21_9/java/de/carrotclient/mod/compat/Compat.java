package de.carrotclient.mod.compat;

import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.fabricmc.fabric.api.client.rendering.v1.HudRenderCallback;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.option.KeyBinding;
import net.minecraft.client.util.InputUtil;
import net.minecraft.item.ItemStack;

import java.util.function.Consumer;

/** Minecraft 1.21.9 and newer: calls that differ between Minecraft versions. */
public final class Compat {
    private Compat() {}

    private static final KeyBinding.Category CATEGORY = KeyBinding.Category.create(net.minecraft.util.Identifier.of("carrotclient", "main"));

    public static KeyBinding key(String id, int code) {
        return KeyBindingHelper.registerKeyBinding(new KeyBinding(id, InputUtil.Type.KEYSYM, code, CATEGORY));
    }

    public static void registerHud(Consumer<DrawContext> renderer) {
        HudRenderCallback.EVENT.register((context, counter) -> renderer.accept(context));
    }

    public static boolean debugHudShown(MinecraftClient client) {
        return client.getDebugHud().shouldShowDebugHud();
    }

    public static void drawItemOverlay(DrawContext context, TextRenderer text, ItemStack stack, int x, int y) {
        context.drawStackOverlay(text, stack, x, y);
    }
}
