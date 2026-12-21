package de.carrotclient.mod;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.option.KeyBinding;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.entity.player.PlayerEntity;
import de.carrotclient.mod.compat.Compat;
import net.minecraft.item.ItemStack;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Everything CarrotClient draws on top of the vanilla HUD. */
public final class CarrotHud {
    private static final int ACCENT = 0xFFFF8A3D;

    private CarrotHud() {}

    public static void render(DrawContext context) {
        MinecraftClient client = MinecraftClient.getInstance();
        PlayerEntity player = client.player;
        if (player == null || client.options.hudHidden || Compat.debugHudShown(client)) return;
        TextRenderer text = client.textRenderer;
        int bottom = renderInfo(context, client, player, text);
        if (Feature.KEYSTROKES.enabled()) renderKeystrokes(context, client, text, bottom + 4);
        if (Feature.ARMOR_HUD.enabled()) renderArmor(context, player, text);
    }

    private static int renderInfo(DrawContext context, MinecraftClient client, PlayerEntity player, TextRenderer text) {
        List<String[]> lines = new ArrayList<>();
        if (Feature.FPS_DISPLAY.enabled()) lines.add(new String[]{"FPS", String.valueOf(client.getCurrentFps())});
        if (Feature.COORDINATES.enabled()) {
            lines.add(new String[]{"XYZ", String.format(Locale.ROOT, "%.1f / %.1f / %.1f", player.getX(), player.getY(), player.getZ())});
            lines.add(new String[]{"Richtung", player.getHorizontalFacing().asString()});
            if (client.world != null) {
                String biome = client.world.getBiome(player.getBlockPos()).getKey()
                        .map(key -> key.getValue().getPath().replace('_', ' ')).orElse("?");
                lines.add(new String[]{"Biom", biome});
            }
        }
        if (lines.isEmpty()) return 2;
        int width = 0;
        for (String[] line : lines) width = Math.max(width, text.getWidth(line[0] + "  " + line[1]));
        int x = 4, y = 4, height = lines.size() * 10 + 6;
        context.fill(x, y, x + width + 10, y + height, 0x90101420);
        context.fill(x, y, x + 2, y + height, ACCENT);
        int row = y + 4;
        for (String[] line : lines) {
            context.drawTextWithShadow(text, line[0], x + 6, row, ACCENT);
            context.drawTextWithShadow(text, line[1], x + 6 + text.getWidth(line[0] + "  "), row, 0xFFFFFFFF);
            row += 10;
        }
        return y + height;
    }

    private static void key(DrawContext context, TextRenderer text, String label, int x, int y, int width, int height, KeyBinding binding) {
        boolean pressed = binding.isPressed();
        context.fill(x, y, x + width, y + height, pressed ? 0xC0FF8A3D : 0x80101420);
        context.drawCenteredTextWithShadow(text, label, x + width / 2, y + (height - 8) / 2, pressed ? 0xFF101420 : 0xFFFFFFFF);
    }

    private static void renderKeystrokes(DrawContext context, MinecraftClient client, TextRenderer text, int top) {
        int size = 20, gap = 2, x = 4;
        key(context, text, "W", x + size + gap, top, size, size, client.options.forwardKey);
        key(context, text, "A", x, top + size + gap, size, size, client.options.leftKey);
        key(context, text, "S", x + size + gap, top + size + gap, size, size, client.options.backKey);
        key(context, text, "D", x + (size + gap) * 2, top + size + gap, size, size, client.options.rightKey);
        int row = top + (size + gap) * 2;
        int full = size * 3 + gap * 2;
        key(context, text, "LMB", x, row, (full - gap) / 2, 14, client.options.attackKey);
        key(context, text, "RMB", x + (full + gap) / 2, row, (full - gap) / 2, 14, client.options.useKey);
        key(context, text, "—", x, row + 16, full, 10, client.options.jumpKey);
    }

    private static void renderArmor(DrawContext context, PlayerEntity player, TextRenderer text) {
        List<ItemStack> stacks = new ArrayList<>();
        for (EquipmentSlot slot : new EquipmentSlot[]{EquipmentSlot.HEAD, EquipmentSlot.CHEST, EquipmentSlot.LEGS, EquipmentSlot.FEET}) stacks.add(player.getEquippedStack(slot));
        stacks.add(player.getMainHandStack());
        int visible = (int) stacks.stream().filter(stack -> !stack.isEmpty()).count();
        if (visible == 0) return;
        int y = context.getScaledWindowHeight() / 2 - visible * 9;
        for (ItemStack stack : stacks) {
            if (stack.isEmpty()) continue;
            context.drawItem(stack, 4, y);
            Compat.drawItemOverlay(context, text, stack, 4, y);
            if (stack.isDamageable()) {
                int left = stack.getMaxDamage() - stack.getDamage();
                float share = left / (float) stack.getMaxDamage();
                int color = share > 0.5f ? 0xFF8BE28B : share > 0.2f ? 0xFFFFD34D : 0xFFFF5A5A;
                context.drawTextWithShadow(text, String.valueOf(left), 23, y + 4, color);
            } else if (stack.getCount() > 1) {
                context.drawTextWithShadow(text, String.valueOf(stack.getCount()), 23, y + 4, 0xFFFFFFFF);
            }
            y += 18;
        }
    }
}
