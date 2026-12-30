package de.carrotclient.mod;

import de.carrotclient.mod.compat.HudHook;
import de.carrotclient.mod.compat.Players;
import de.carrotclient.mod.compat.Screens;
import de.carrotclient.mod.compat.Texts;
import net.fabricmc.api.ClientModInitializer;
import net.minecraft.ChatFormatting;
import net.minecraft.client.Minecraft;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;

public final class CarrotClient implements ClientModInitializer {
    public static final Logger LOGGER = LogManager.getLogger("CarrotClient");

    private static boolean ready;
    private static boolean fullbrightApplied;

    @Override
    public void onInitializeClient() {
        CarrotConfig.get();
        CarrotKey.values(); // registers the keys
        HudHook.register(CarrotHud::render);
        ready = true;
        LOGGER.info("CarrotClient mods loaded. Right Shift opens the menu.");
    }

    /** False until the mod has registered its keys; the mixins are active earlier. */
    public static boolean ready() {
        return ready;
    }

    /** Called by MinecraftMixin at the end of every client tick. */
    public static void tick(Minecraft client) {
        if (!ready) return;
        if (!fullbrightApplied && client.options != null) {
            Fullbright.apply();
            fullbrightApplied = true;
        }
        boolean playing = Screens.current(client) == null;
        while (CarrotKey.MENU.consumeClick()) {
            if (playing) Screens.open(client, new CarrotMenuScreen(null));
        }
        while (CarrotKey.FULLBRIGHT.consumeClick()) {
            Feature.FULLBRIGHT.toggle();
            if (client.player != null) {
                boolean on = Feature.FULLBRIGHT.enabled();
                Players.overlay(client.player, Texts.translatable("carrotclient.toast.fullbright",
                        Texts.translatable(on ? "carrotclient.on" : "carrotclient.off").withStyle(on ? ChatFormatting.GREEN : ChatFormatting.RED)));
            }
        }
        Zoom.update(CarrotKey.ZOOM.isDown(), client);
        if (Feature.TOGGLE_SPRINT.enabled() && client.player != null && playing
                && client.options.keyUp.isDown() && !client.player.isShiftKeyDown()
                && !client.player.horizontalCollision && (client.player.getFoodData().getFoodLevel() > 6 || Players.mayFly(client.player))) {
            client.player.setSprinting(true);
        }
    }
}
