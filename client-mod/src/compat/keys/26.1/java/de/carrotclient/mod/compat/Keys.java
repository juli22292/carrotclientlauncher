package de.carrotclient.mod.compat;

import com.mojang.blaze3d.platform.InputConstants;
import net.fabricmc.fabric.api.client.keymapping.v1.KeyMappingHelper;
import net.minecraft.client.KeyMapping;
import net.minecraft.resources.Identifier;

/** Minecraft 26.1 and newer: Fabric calls key bindings key mappings. The key codes changed in 26.3, so they come from the game. */
public final class Keys {
    private Keys() {}

    private static final KeyMapping.Category CATEGORY = KeyMapping.Category.register(Identifier.fromNamespaceAndPath("carrotclient", "main"));
    public static final int RIGHT_SHIFT = InputConstants.KEY_RSHIFT;
    public static final int C = InputConstants.KEY_C;
    public static final int NONE = InputConstants.UNKNOWN.getValue();

    public static KeyMapping register(String id, int code) {
        return KeyMappingHelper.registerKeyMapping(new KeyMapping(id, code, CATEGORY));
    }

    /** The key the player has chosen for a binding. */
    public static InputConstants.Key bound(KeyMapping binding) {
        return KeyMappingHelper.getBoundKeyOf(binding);
    }
}
