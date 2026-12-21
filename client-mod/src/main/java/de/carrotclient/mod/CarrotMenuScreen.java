package de.carrotclient.mod;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.screen.narration.NarrationMessageBuilder;
import net.minecraft.client.gui.screen.narration.NarrationPart;
import net.minecraft.client.gui.widget.ClickableWidget;
import net.minecraft.text.OrderedText;
import net.minecraft.text.Text;

import java.util.List;

/** The in-game menu that opens with Right Shift: a pixel panel with one card per feature. */
public class CarrotMenuScreen extends Screen {
    static final int ORANGE = 0xFFFF8A3D;
    static final int ORANGE_DARK = 0xFFB9501A;
    static final int PANEL = 0xD90A1020;
    static final int CARD = 0xCC101A32;
    static final int CARD_HOVER = 0xE0182650;
    static final int LINE = 0xFF2A3B66;
    static final int MUTED = 0xFF8794B8;
    private static final int CARD_WIDTH = 168;
    private static final int CARD_HEIGHT = 40;
    private static final int GAP = 5;
    private static final int RAIL = 52;
    private static final String[] CARROT = {
            "..............G.", "...........G.GG.", "...........GGGg.", "..........gGGG..",
            ".........OOgG...", "........OOOO....", ".......oOOOd....", "......oOOOOd....",
            ".....OOOdOd.....", "....oOOOOd......", "...OOOdOd.......", "...OOOOd........",
            "..OOOd..........", "..OOd...........", ".Od.............", "................"
    };

    private final Screen parent;
    private int left, top, right, bottom, gridLeft, gridTop;

    public CarrotMenuScreen(Screen parent) {
        super(Text.translatable("carrotclient.menu.title"));
        this.parent = parent;
    }

    @Override
    protected void init() {
        Feature[] features = Feature.values();
        int rows = (features.length + 1) / 2;
        int gridWidth = CARD_WIDTH * 2 + GAP;
        int gridHeight = rows * (CARD_HEIGHT + GAP) - GAP;
        int panelWidth = RAIL + 8 + gridWidth + 24;
        int panelHeight = gridHeight + 62;
        left = (this.width - panelWidth) / 2;
        top = Math.max(4, (this.height - panelHeight) / 2);
        right = left + panelWidth;
        bottom = top + panelHeight;
        gridLeft = left + RAIL + 8 + 12;
        gridTop = top + 36;
        for (int i = 0; i < features.length; i++) {
            int x = gridLeft + (i % 2) * (CARD_WIDTH + GAP);
            int y = gridTop + (i / 2) * (CARD_HEIGHT + GAP);
            addDrawableChild(new FeatureCard(features[i], x, y, CARD_WIDTH, CARD_HEIGHT));
        }
    }

    private static void carrot(DrawContext context, int x, int y, int scale) {
        for (int row = 0; row < CARROT.length; row++) {
            for (int col = 0; col < 16; col++) {
                int color = switch (CARROT[row].charAt(col)) {
                    case 'O' -> ORANGE;
                    case 'o' -> 0xFFFFC08A;
                    case 'd' -> 0xFFC9561B;
                    case 'G' -> 0xFF6CC24A;
                    case 'g' -> 0xFF3E8A35;
                    default -> 0;
                };
                if (color != 0) context.fill(x + col * scale, y + row * scale, x + (col + 1) * scale, y + (row + 1) * scale, color);
            }
        }
    }

    static void frame(DrawContext context, int x1, int y1, int x2, int y2, int color) {
        context.fill(x1, y1, x2, y1 + 1, color);
        context.fill(x1, y2 - 1, x2, y2, color);
        context.fill(x1, y1, x1 + 1, y2, color);
        context.fill(x2 - 1, y1, x2, y2, color);
    }

    @Override
    public void renderBackground(DrawContext context, int mouseX, int mouseY, float delta) {
        super.renderBackground(context, mouseX, mouseY, delta);
        // Left rail with the mascot, then the main panel.
        context.fill(left, top, left + RAIL, bottom, 0xE0102047);
        frame(context, left, top, left + RAIL, bottom, 0xFF24397A);
        carrot(context, left + (RAIL - 32) / 2, top + 10, 2);
        int panelLeft = left + RAIL + 8;
        context.fill(panelLeft, top, right, bottom, PANEL);
        frame(context, panelLeft, top, right, bottom, LINE);
        context.fill(panelLeft + 1, top + 27, right - 1, top + 28, LINE);
    }

    @Override
    public void render(DrawContext context, int mouseX, int mouseY, float delta) {
        super.render(context, mouseX, mouseY, delta);
        TextRenderer text = this.textRenderer;
        int panelLeft = left + RAIL + 8;
        // Header: active "MODS" tab and the brand.
        Text tab = Text.translatable("carrotclient.menu.mods");
        int tabWidth = text.getWidth(tab) + 16;
        context.fill(panelLeft + 10, top + 7, panelLeft + 10 + tabWidth, top + 22, 0xFF1A3170);
        context.fill(panelLeft + 10, top + 20, panelLeft + 10 + tabWidth, top + 22, ORANGE);
        context.drawText(text, tab, panelLeft + 18, top + 10, 0xFFFFFFFF, true);
        int brandX = right - 12 - text.getWidth("CARROTCLIENT");
        context.drawText(text, "CARROT", brandX, top + 10, ORANGE, true);
        context.drawText(text, "CLIENT", brandX + text.getWidth("CARROT"), top + 10, 0xFFFFFFFF, true);
        Text hint = Text.translatable("carrotclient.menu.hint");
        context.drawText(text, hint, gridLeft, bottom - 16, MUTED, false);
        Text rail = Text.literal("MENU");
        context.drawText(text, rail, left + (RAIL - text.getWidth(rail)) / 2, top + 50, 0xFF9FB0DC, false);
    }

    @Override
    public boolean shouldPause() {
        return false;
    }

    @Override
    public void close() {
        if (this.client != null) this.client.setScreen(parent);
    }

    /** One clickable feature card: name, short description and an ON/OFF tag. */
    private static final class FeatureCard extends ClickableWidget {
        private final Feature feature;

        FeatureCard(Feature feature, int x, int y, int width, int height) {
            super(x, y, width, height, Text.translatable(feature.translationKey()));
            this.feature = feature;
        }

        @Override
        protected void renderWidget(DrawContext context, int mouseX, int mouseY, float delta) {
            TextRenderer text = MinecraftClient.getInstance().textRenderer;
            boolean on = feature.enabled();
            int x = getX(), y = getY(), w = getWidth(), h = getHeight();
            context.fill(x, y, x + w, y + h, isHovered() ? CARD_HOVER : CARD);
            frame(context, x, y, x + w, y + h, isHovered() ? 0xFF3B5190 : LINE);
            context.fill(x + 1, y + h - 2, x + w - 1, y + h - 1, on ? ORANGE_DARK : 0xFF0A1022);
            // State tag on the right.
            Text state = Text.translatable(on ? "carrotclient.on" : "carrotclient.off");
            int tagWidth = 26;
            int tagX = x + w - tagWidth - 6, tagY = y + 6;
            context.fill(tagX, tagY, tagX + tagWidth, tagY + 12, on ? 0xFF1F4D1C : 0xFF1A1F30);
            frame(context, tagX, tagY, tagX + tagWidth, tagY + 12, on ? 0xFF3D8F3A : 0xFF2A3045);
            context.drawCenteredTextWithShadow(text, state, tagX + tagWidth / 2, tagY + 2, on ? 0xFFA6F08F : 0xFF8A92AB);
            // Name and description.
            int textWidth = w - tagWidth - 18;
            context.drawText(text, getMessage().copy().formatted(net.minecraft.util.Formatting.BOLD), x + 7, y + 6, on ? 0xFFFFFFFF : 0xFFC9D2EC, true);
            List<OrderedText> lines = text.wrapLines(Text.translatable(feature.translationKey() + ".tip"), textWidth);
            for (int i = 0; i < Math.min(2, lines.size()); i++) context.drawText(text, lines.get(i), x + 7, y + 18 + i * 9, MUTED, false);
        }

        @Override
        public void onClick(double mouseX, double mouseY) {
            feature.toggle();
        }

        @Override
        protected void appendClickableNarrations(NarrationMessageBuilder builder) {
            builder.put(NarrationPart.TITLE, getMessage().copy().append(": ").append(Text.translatable(feature.enabled() ? "carrotclient.on" : "carrotclient.off")));
        }
    }
}
