package de.carrotclient.mod;

import de.carrotclient.mod.compat.Biomes;
import de.carrotclient.mod.compat.DebugHud;
import de.carrotclient.mod.compat.Draw;
import de.carrotclient.mod.compat.Fps;
import de.carrotclient.mod.compat.Screens;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Everything CarrotClient draws on top of the vanilla HUD. */
public final class CarrotHud {
    private static final int ACCENT = 0xFFFF8A3D;

    private CarrotHud() {}

    public static void render(Draw draw) {
        Minecraft client = Minecraft.getInstance();
        Player player = client.player;
        if (player == null || Screens.hudHidden(client) || DebugHud.shown(client)) return;
        int bottom = renderInfo(draw, client, player);
        if (Feature.KEYSTROKES.enabled()) renderKeystrokes(draw, client, bottom + 4);
        if (Feature.ARMOR_HUD.enabled()) renderArmor(draw, player);
    }

    private static int renderInfo(Draw draw, Minecraft client, Player player) {
        List<String[]> lines = new ArrayList<>();
        if (Feature.FPS_DISPLAY.enabled()) lines.add(new String[]{"FPS", Fps.current(client)});
        if (Feature.COORDINATES.enabled()) {
            lines.add(new String[]{"XYZ", String.format(Locale.ROOT, "%.1f / %.1f / %.1f", player.getX(), player.getY(), player.getZ())});
            lines.add(new String[]{"Richtung", player.getDirection().getName()});
            if (client.level != null) {
                lines.add(new String[]{"Biom", Biomes.name(client, player.blockPosition())});
            }
        }
        if (lines.isEmpty()) return 2;
        int width = 0;
        for (String[] line : lines) width = Math.max(width, draw.width(line[0] + "  " + line[1]));
        int x = 4, y = 4, height = lines.size() * 10 + 6;
        draw.fill(x, y, x + width + 10, y + height, 0x90101420);
        draw.fill(x, y, x + 2, y + height, ACCENT);
        int row = y + 4;
        for (String[] line : lines) {
            draw.text(line[0], x + 6, row, ACCENT, true);
            draw.text(line[1], x + 6 + draw.width(line[0] + "  "), row, 0xFFFFFFFF, true);
            row += 10;
        }
        return y + height;
    }

    private static void key(Draw draw, String label, int x, int y, int width, int height, KeyMapping binding) {
        boolean pressed = binding.isDown();
        draw.fill(x, y, x + width, y + height, pressed ? 0xC0FF8A3D : 0x80101420);
        draw.centered(label, x + width / 2, y + (height - 8) / 2, pressed ? 0xFF101420 : 0xFFFFFFFF);
    }

    private static void renderKeystrokes(Draw draw, Minecraft client, int top) {
        int size = 20, gap = 2, x = 4;
        key(draw, "W", x + size + gap, top, size, size, client.options.keyUp);
        key(draw, "A", x, top + size + gap, size, size, client.options.keyLeft);
        key(draw, "S", x + size + gap, top + size + gap, size, size, client.options.keyDown);
        key(draw, "D", x + (size + gap) * 2, top + size + gap, size, size, client.options.keyRight);
        int row = top + (size + gap) * 2;
        int full = size * 3 + gap * 2;
        key(draw, "LMB", x, row, (full - gap) / 2, 14, client.options.keyAttack);
        key(draw, "RMB", x + (full + gap) / 2, row, (full - gap) / 2, 14, client.options.keyUse);
        key(draw, "—", x, row + 16, full, 10, client.options.keyJump);
    }

    private static void renderArmor(Draw draw, Player player) {
        List<ItemStack> stacks = new ArrayList<>();
        for (EquipmentSlot slot : new EquipmentSlot[]{EquipmentSlot.HEAD, EquipmentSlot.CHEST, EquipmentSlot.LEGS, EquipmentSlot.FEET}) stacks.add(player.getItemBySlot(slot));
        stacks.add(player.getMainHandItem());
        int visible = (int) stacks.stream().filter(stack -> !stack.isEmpty()).count();
        if (visible == 0) return;
        int y = draw.screenHeight() / 2 - visible * 9;
        for (ItemStack stack : stacks) {
            if (stack.isEmpty()) continue;
            draw.item(stack, 4, y);
            if (stack.isDamageableItem()) {
                int left = stack.getMaxDamage() - stack.getDamageValue();
                float share = left / (float) stack.getMaxDamage();
                int color = share > 0.5f ? 0xFF8BE28B : share > 0.2f ? 0xFFFFD34D : 0xFFFF5A5A;
                draw.text(String.valueOf(left), 23, y + 4, color, true);
            } else if (stack.getCount() > 1) {
                draw.text(String.valueOf(stack.getCount()), 23, y + 4, 0xFFFFFFFF, true);
            }
            y += 18;
        }
    }
}
