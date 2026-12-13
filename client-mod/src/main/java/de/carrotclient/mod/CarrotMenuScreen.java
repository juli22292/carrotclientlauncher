package de.carrotclient.mod;

import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.tooltip.Tooltip;
import net.minecraft.client.gui.widget.ButtonWidget;
import net.minecraft.screen.ScreenTexts;
import net.minecraft.text.MutableText;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;

/** The in-game menu that opens with Right Shift. */
public class CarrotMenuScreen extends Screen {
    private static final int ACCENT = 0xFFFF8A3D;
    private static final int BUTTON_WIDTH = 170;
    private static final int BUTTON_HEIGHT = 20;
    private static final int GAP = 6;
    private final Screen parent;
    private int panelLeft, panelTop, panelRight, panelBottom;

    public CarrotMenuScreen(Screen parent) {
        super(Text.translatable("carrotclient.menu.title"));
        this.parent = parent;
    }

    private static Text label(Feature feature) {
        boolean on = feature.enabled();
        MutableText state = Text.translatable(on ? "carrotclient.on" : "carrotclient.off").formatted(on ? Formatting.GREEN : Formatting.RED, Formatting.BOLD);
        return Text.translatable(feature.translationKey()).append(": ").append(state);
    }

    @Override
    protected void init() {
        Feature[] features = Feature.values();
        int rows = (features.length + 1) / 2;
        int gridWidth = BUTTON_WIDTH * 2 + GAP;
        int gridHeight = rows * (BUTTON_HEIGHT + GAP) - GAP;
        int left = (this.width - gridWidth) / 2;
        int top = (this.height - gridHeight) / 2 + 4;
        panelLeft = left - 16;
        panelRight = left + gridWidth + 16;
        panelTop = top - 44;
        panelBottom = top + gridHeight + 44;
        for (int i = 0; i < features.length; i++) {
            Feature feature = features[i];
            int x = left + (i % 2) * (BUTTON_WIDTH + GAP);
            int y = top + (i / 2) * (BUTTON_HEIGHT + GAP);
            addDrawableChild(ButtonWidget.builder(label(feature), button -> {
                        feature.toggle();
                        button.setMessage(label(feature));
                    })
                    .dimensions(x, y, BUTTON_WIDTH, BUTTON_HEIGHT)
                    .tooltip(Tooltip.of(Text.translatable(feature.translationKey() + ".tip")))
                    .build());
        }
        addDrawableChild(ButtonWidget.builder(Text.translatable("carrotclient.menu.done"), button -> close())
                .dimensions(this.width / 2 - 60, top + gridHeight + 14, 120, BUTTON_HEIGHT)
                .build());
    }

    @Override
    public void renderBackground(DrawContext context, int mouseX, int mouseY, float delta) {
        super.renderBackground(context, mouseX, mouseY, delta);
        context.fill(panelLeft, panelTop, panelRight, panelBottom, 0xE0101420);
        context.fill(panelLeft, panelTop, panelRight, panelTop + 2, ACCENT);
        context.fill(panelLeft, panelBottom - 1, panelRight, panelBottom, 0x60FF8A3D);
        context.fill(panelLeft, panelTop, panelLeft + 1, panelBottom, 0x40FFFFFF);
        context.fill(panelRight - 1, panelTop, panelRight, panelBottom, 0x40FFFFFF);
    }

    @Override
    public void render(DrawContext context, int mouseX, int mouseY, float delta) {
        super.render(context, mouseX, mouseY, delta);
        context.getMatrices().push();
        context.getMatrices().translate(this.width / 2f, panelTop + 10, 0);
        context.getMatrices().scale(1.5f, 1.5f, 1f);
        context.drawCenteredTextWithShadow(this.textRenderer, Text.literal("Carrot").formatted(Formatting.GOLD, Formatting.BOLD)
                .append(Text.literal("Client").formatted(Formatting.WHITE, Formatting.BOLD)), 0, 0, 0xFFFFFF);
        context.getMatrices().pop();
        context.drawCenteredTextWithShadow(this.textRenderer, Text.translatable("carrotclient.menu.subtitle"), this.width / 2, panelTop + 27, 0xA0A8C0);
    }

    @Override
    public boolean shouldPause() {
        return false;
    }

    @Override
    public void close() {
        if (this.client != null) this.client.setScreen(parent);
    }
}
