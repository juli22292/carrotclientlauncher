package de.carrotclient.mod.compat;

import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.network.chat.Component;
import net.minecraft.util.FormattedCharSequence;
import net.minecraft.world.item.ItemStack;

import java.util.List;

/** Minecraft 26.1 and newer: drawing with GuiGraphicsExtractor. */
public final class Draw {
    private final GuiGraphicsExtractor context;
    private final Font font = Minecraft.getInstance().font;

    public Draw(GuiGraphicsExtractor context) {
        this.context = context;
    }

    public void fill(int x1, int y1, int x2, int y2, int color) {
        context.fill(x1, y1, x2, y2, color);
    }

    public void text(String text, int x, int y, int color, boolean shadow) {
        context.text(font, text, x, y, color, shadow);
    }

    public void text(Component text, int x, int y, int color, boolean shadow) {
        context.text(font, text, x, y, color, shadow);
    }

    public void centered(String text, int x, int y, int color) {
        text(text, x - width(text) / 2, y, color, true);
    }

    public void centered(Component text, int x, int y, int color) {
        text(text, x - width(text) / 2, y, color, true);
    }

    /** Draws at most max lines of a text that is wrapped to the given width. */
    public void wrapped(Component text, int x, int y, int width, int max, int color) {
        List<FormattedCharSequence> lines = font.split(text, width);
        for (int i = 0; i < Math.min(max, lines.size()); i++) context.text(font, lines.get(i), x, y + i * 9, color, false);
    }

    public void item(ItemStack stack, int x, int y) {
        context.item(stack, x, y);
        context.itemDecorations(font, stack, x, y);
    }

    public int width(String text) {
        return font.width(text);
    }

    public int width(Component text) {
        return font.width(text);
    }

    public int screenHeight() {
        return Minecraft.getInstance().getWindow().getGuiScaledHeight();
    }
}
