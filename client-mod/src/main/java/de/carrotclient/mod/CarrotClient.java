package de.carrotclient.mod;

import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.fabricmc.fabric.api.client.rendering.v1.HudRenderCallback;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.option.KeyBinding;
import net.minecraft.client.util.InputUtil;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import org.lwjgl.glfw.GLFW;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public final class CarrotClient implements ClientModInitializer {
    public static final String MOD_ID = "carrotclient";
    public static final Logger LOGGER = LoggerFactory.getLogger("CarrotClient");

    private static KeyBinding menuKey;
    private static KeyBinding zoomKey;
    private static KeyBinding fullbrightKey;
    private boolean fullbrightApplied;

    @Override
    public void onInitializeClient() {
        CarrotConfig.get();
        menuKey = KeyBindingHelper.registerKeyBinding(new KeyBinding("key.carrotclient.menu", InputUtil.Type.KEYSYM, GLFW.GLFW_KEY_RIGHT_SHIFT, "category.carrotclient"));
        zoomKey = KeyBindingHelper.registerKeyBinding(new KeyBinding("key.carrotclient.zoom", InputUtil.Type.KEYSYM, GLFW.GLFW_KEY_C, "category.carrotclient"));
        fullbrightKey = KeyBindingHelper.registerKeyBinding(new KeyBinding("key.carrotclient.fullbright", InputUtil.Type.KEYSYM, GLFW.GLFW_KEY_UNKNOWN, "category.carrotclient"));

        ClientTickEvents.END_CLIENT_TICK.register(this::tick);
        HudRenderCallback.EVENT.register(CarrotHud::render);
        LOGGER.info("CarrotClient mods loaded. Right Shift opens the menu.");
    }

    private void tick(MinecraftClient client) {
        if (!fullbrightApplied && client.options != null) {
            Fullbright.apply();
            fullbrightApplied = true;
        }
        while (menuKey.wasPressed()) {
            if (client.currentScreen == null) client.setScreen(new CarrotMenuScreen(null));
        }
        while (fullbrightKey.wasPressed()) {
            Feature.FULLBRIGHT.toggle();
            if (client.player != null) {
                boolean on = Feature.FULLBRIGHT.enabled();
                client.player.sendMessage(Text.translatable("carrotclient.toast.fullbright",
                        Text.translatable(on ? "carrotclient.on" : "carrotclient.off").formatted(on ? Formatting.GREEN : Formatting.RED)), true);
            }
        }
        Zoom.update(zoomKey.isPressed(), client);
        if (Feature.TOGGLE_SPRINT.enabled() && client.player != null && client.currentScreen == null
                && client.options.forwardKey.isPressed() && !client.player.isSneaking()
                && !client.player.horizontalCollision && (client.player.getHungerManager().getFoodLevel() > 6 || client.player.getAbilities().allowFlying)) {
            client.player.setSprinting(true);
        }
    }
}
