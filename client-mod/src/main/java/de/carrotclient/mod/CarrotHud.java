package de.carrotclient.mod;

import com.mojang.blaze3d.systems.RenderSystem;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.option.KeyBinding;
import net.minecraft.client.render.RenderTickCounter;
import net.minecraft.component.DataComponentTypes;
import net.minecraft.component.type.FoodComponent;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.player.HungerManager;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.ItemStack;
import net.minecraft.text.Text;
import net.minecraft.util.Identifier;
import net.minecraft.util.Util;
import net.minecraft.util.math.MathHelper;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Everything CarrotClient draws on top of the vanilla HUD. */
public final class CarrotHud {
    private static final int ACCENT = 0xFFFF8A3D;
    private static final int SATURATION = 0xFFFFD34D;
    private static final Identifier FOOD_FULL = Identifier.ofVanilla("hud/food_full");
    private static final Identifier FOOD_HALF = Identifier.ofVanilla("hud/food_half");

    private CarrotHud() {}

    public static void render(DrawContext context, RenderTickCounter counter) {
        MinecraftClient client = MinecraftClient.getInstance();
        PlayerEntity player = client.player;
        if (player == null || client.options.hudHidden || client.getDebugHud().shouldShowDebugHud()) return;
        TextRenderer text = client.textRenderer;
        int bottom = renderInfo(context, client, player, text);
        if (Feature.KEYSTROKES.enabled()) renderKeystrokes(context, client, text, bottom + 4);
        if (Feature.ARMOR_HUD.enabled()) renderArmor(context, player, text);
        if (client.interactionManager != null && client.interactionManager.hasStatusBars()
                && !(player.getVehicle() instanceof LivingEntity)) {
            renderHunger(context, player, text);
        }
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
        for (int slot = 3; slot >= 0; slot--) stacks.add(player.getInventory().getArmorStack(slot));
        stacks.add(player.getMainHandStack());
        int visible = (int) stacks.stream().filter(stack -> !stack.isEmpty()).count();
        if (visible == 0) return;
        int y = context.getScaledWindowHeight() / 2 - visible * 9;
        for (ItemStack stack : stacks) {
            if (stack.isEmpty()) continue;
            context.drawItem(stack, 4, y);
            context.drawItemInSlot(text, stack, 4, y);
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

    private static void renderHunger(DrawContext context, PlayerEntity player, TextRenderer text) {
        HungerManager hunger = player.getHungerManager();
        int right = context.getScaledWindowWidth() / 2 + 91;
        int top = context.getScaledWindowHeight() - 39;

        if (Feature.FOOD_PREVIEW.enabled()) {
            ItemStack stack = player.getMainHandStack();
            FoodComponent food = stack.get(DataComponentTypes.FOOD);
            if (food == null) {
                stack = player.getOffHandStack();
                food = stack.get(DataComponentTypes.FOOD);
            }
            if (food != null) {
                int current = hunger.getFoodLevel();
                int after = Math.min(20, current + food.nutrition());
                float alpha = 0.45f + 0.35f * MathHelper.sin(Util.getMeasuringTimeMs() / 160f);
                RenderSystem.enableBlend();
                RenderSystem.setShaderColor(1f, 1f, 1f, alpha);
                for (int i = 0; i < 10; i++) {
                    int full = i * 2 + 2, half = i * 2 + 1;
                    if (after < half || current >= full) continue;
                    int x = right - i * 8 - 9;
                    context.drawGuiTexture(after >= full ? FOOD_FULL : FOOD_HALF, x, top, 9, 9);
                }
                RenderSystem.setShaderColor(1f, 1f, 1f, 1f);
                RenderSystem.disableBlend();
                float saturationAfter = Math.min(after, hunger.getSaturationLevel() + food.saturation());
                Text info = Text.literal(String.format(Locale.ROOT, "+%d • %.1f", after - current, saturationAfter));
                context.drawTextWithShadow(text, info, right - text.getWidth(info), top - 10, SATURATION);
            }
        }

        if (Feature.HUNGER_OVERLAY.enabled()) {
            float saturation = hunger.getSaturationLevel();
            for (int i = 0; i < 10 && saturation > i * 2; i++) {
                float part = Math.min(1f, (saturation - i * 2) / 2f);
                int x = right - i * 8 - 9;
                int width = Math.max(2, Math.round(9 * part));
                int from = x + 9 - width;
                context.fill(from, top, x + 9, top + 1, SATURATION);
                context.fill(from, top + 8, x + 9, top + 9, SATURATION);
                context.fill(x + 8, top, x + 9, top + 9, SATURATION);
                if (part >= 1f) context.fill(x, top, x + 1, top + 9, SATURATION);
            }
        }
    }
}
