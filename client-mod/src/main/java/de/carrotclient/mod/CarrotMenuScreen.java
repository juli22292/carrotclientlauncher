package de.carrotclient.mod;

import de.carrotclient.mod.compat.ClickCard;
import de.carrotclient.mod.compat.CompatScreen;
import de.carrotclient.mod.compat.Draw;
import de.carrotclient.mod.compat.Screens;
import de.carrotclient.mod.compat.Texts;
import net.minecraft.ChatFormatting;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

/** The in-game menu that opens with Right Shift: a pixel panel with one card per feature. */
public class CarrotMenuScreen extends CompatScreen {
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
        super(Texts.translatable("carrotclient.menu.title"));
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
            addCard(new FeatureCard(features[i], x, y));
        }
    }

    private static int pixel(char code) {
        switch (code) {
            case 'O': return ORANGE;
            case 'o': return 0xFFFFC08A;
            case 'd': return 0xFFC9561B;
            case 'G': return 0xFF6CC24A;
            case 'g': return 0xFF3E8A35;
            default: return 0;
        }
    }

    private static void carrot(Draw draw, int x, int y, int scale) {
        for (int row = 0; row < CARROT.length; row++) {
            for (int col = 0; col < 16; col++) {
                int color = pixel(CARROT[row].charAt(col));
                if (color != 0) draw.fill(x + col * scale, y + row * scale, x + (col + 1) * scale, y + (row + 1) * scale, color);
            }
        }
    }

    static void frame(Draw draw, int x1, int y1, int x2, int y2, int color) {
        draw.fill(x1, y1, x2, y1 + 1, color);
        draw.fill(x1, y2 - 1, x2, y2, color);
        draw.fill(x1, y1, x1 + 1, y2, color);
        draw.fill(x2 - 1, y1, x2, y2, color);
    }

    @Override
    protected void paintBackground(Draw draw) {
        // Left rail with the mascot, then the main panel.
        draw.fill(left, top, left + RAIL, bottom, 0xE0102047);
        frame(draw, left, top, left + RAIL, bottom, 0xFF24397A);
        carrot(draw, left + (RAIL - 32) / 2, top + 10, 2);
        int panelLeft = left + RAIL + 8;
        draw.fill(panelLeft, top, right, bottom, PANEL);
        frame(draw, panelLeft, top, right, bottom, LINE);
        draw.fill(panelLeft + 1, top + 27, right - 1, top + 28, LINE);
    }

    @Override
    protected void paint(Draw draw) {
        int panelLeft = left + RAIL + 8;
        // Header: active "MODS" tab and the brand.
        Component tab = Texts.translatable("carrotclient.menu.mods");
        int tabWidth = draw.width(tab) + 16;
        draw.fill(panelLeft + 10, top + 7, panelLeft + 10 + tabWidth, top + 22, 0xFF1A3170);
        draw.fill(panelLeft + 10, top + 20, panelLeft + 10 + tabWidth, top + 22, ORANGE);
        draw.text(tab, panelLeft + 18, top + 10, 0xFFFFFFFF, true);
        int brandX = right - 12 - draw.width("CARROTCLIENT");
        draw.text("CARROT", brandX, top + 10, ORANGE, true);
        draw.text("CLIENT", brandX + draw.width("CARROT"), top + 10, 0xFFFFFFFF, true);
        Component hint = Texts.translatable("carrotclient.menu.hint");
        draw.text(hint, gridLeft, bottom - 16, MUTED, false);
        Component rail = Texts.literal("MENU");
        draw.text(rail, left + (RAIL - draw.width(rail)) / 2, top + 50, 0xFF9FB0DC, false);
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }

    @Override
    public void onClose() {
        Screens.open(Minecraft.getInstance(), parent);
    }

    /** One clickable feature card: name, short description and an ON/OFF tag. */
    private static final class FeatureCard extends ClickCard {
        private final Feature feature;
        private final int left, top;

        FeatureCard(Feature feature, int left, int top) {
            super(left, top, CARD_WIDTH, CARD_HEIGHT, Texts.translatable(feature.translationKey()));
            this.feature = feature;
            this.left = left;
            this.top = top;
        }

        @Override
        protected void paint(Draw draw, boolean hovered) {
            boolean on = feature.enabled();
            int x = left, y = top, w = CARD_WIDTH, h = CARD_HEIGHT;
            draw.fill(x, y, x + w, y + h, hovered ? CARD_HOVER : CARD);
            frame(draw, x, y, x + w, y + h, hovered ? 0xFF3B5190 : LINE);
            draw.fill(x + 1, y + h - 2, x + w - 1, y + h - 1, on ? ORANGE_DARK : 0xFF0A1022);
            // State tag on the right.
            Component state = Texts.translatable(on ? "carrotclient.on" : "carrotclient.off");
            int tagWidth = 26;
            int tagX = x + w - tagWidth - 6, tagY = y + 4;
            draw.fill(tagX, tagY, tagX + tagWidth, tagY + 12, on ? 0xFF1F4D1C : 0xFF1A1F30);
            frame(draw, tagX, tagY, tagX + tagWidth, tagY + 12, on ? 0xFF3D8F3A : 0xFF2A3045);
            draw.centered(state, tagX + tagWidth / 2, tagY + 2, on ? 0xFFA6F08F : 0xFF8A92AB);
            // Name and description.
            draw.text(getMessage().copy().withStyle(ChatFormatting.BOLD), x + 7, y + 6, on ? 0xFFFFFFFF : 0xFFC9D2EC, true);
            draw.wrapped(Texts.translatable(feature.translationKey() + ".tip"), x + 7, y + 18, w - 14, 2, MUTED);
        }

        @Override
        protected void clicked() {
            feature.toggle();
        }

        @Override
        protected Component narration() {
            return getMessage().copy().append(": ").append(Texts.translatable(feature.enabled() ? "carrotclient.on" : "carrotclient.off"));
        }
    }
}
