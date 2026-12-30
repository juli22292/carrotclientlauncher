package de.carrotclient.mod;

import com.mojang.blaze3d.platform.InputConstants;
import de.carrotclient.mod.compat.Keys;
import net.minecraft.client.KeyMapping;

/**
 * A key of the mod with its own state. Before 1.21.9 Minecraft reports a key only to one binding, and C belongs to
 * "Save Hotbar Activator" by default, so the zoom would never react. KeyMappingMixin tells every CarrotKey directly.
 */
public enum CarrotKey {
    MENU("key.carrotclient.menu", Keys.RIGHT_SHIFT),
    ZOOM("key.carrotclient.zoom", Keys.C),
    FULLBRIGHT("key.carrotclient.fullbright", Keys.NONE);

    private final KeyMapping binding;
    private int clicks;
    private boolean down;

    CarrotKey(String id, int code) {
        binding = Keys.register(id, code);
    }

    private boolean matches(InputConstants.Key key) {
        return !key.equals(InputConstants.UNKNOWN) && key.equals(Keys.bound(binding));
    }

    public boolean isDown() {
        return down;
    }

    /** True once for every press since the last call. */
    public boolean consumeClick() {
        if (clicks == 0) return false;
        clicks--;
        return true;
    }

    /** A key was pressed while no screen was open. */
    public static void click(InputConstants.Key key) {
        for (CarrotKey own : values()) if (own.matches(key)) own.clicks++;
    }

    public static void set(InputConstants.Key key, boolean down) {
        for (CarrotKey own : values()) if (own.matches(key)) own.down = down;
    }

    public static void releaseAll() {
        for (CarrotKey own : values()) {
            own.down = false;
            own.clicks = 0;
        }
    }
}
