package de.carrotclient.mod.compat;

import com.mojang.blaze3d.platform.InputConstants;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.minecraft.client.KeyMapping;
import net.minecraft.resources.Identifier;
import org.lwjgl.glfw.GLFW;

/** Minecraft 1.21.11: ResourceLocation became Identifier. */
public final class Keys {
    private Keys() {}

    private static final KeyMapping.Category CATEGORY = KeyMapping.Category.register(Identifier.fromNamespaceAndPath("carrotclient", "main"));
    public static final int RIGHT_SHIFT = GLFW.GLFW_KEY_RIGHT_SHIFT;
    public static final int C = GLFW.GLFW_KEY_C;
    public static final int NONE = InputConstants.UNKNOWN.getValue();

    public static KeyMapping register(String id, int code) {
        return KeyBindingHelper.registerKeyBinding(new KeyMapping(id, code, CATEGORY));
    }

    /** The key the player has chosen for a binding. */
    public static InputConstants.Key bound(KeyMapping binding) {
        return KeyBindingHelper.getBoundKeyOf(binding);
    }
}
