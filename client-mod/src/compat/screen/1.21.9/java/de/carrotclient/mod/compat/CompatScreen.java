package de.carrotclient.mod.compat;

import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

/** Minecraft 1.21.9 to 1.21.11: clicks arrive as events. */
public abstract class CompatScreen extends Screen {
    protected CompatScreen(Component title) {
        super(title);
    }

    /** Drawn below the cards. */
    protected abstract void paintBackground(Draw draw);

    /** Drawn above the cards. */
    protected abstract void paint(Draw draw);

    protected void addCard(ClickCard card) {
        addRenderableWidget(card);
    }

    @Override
    public void renderBackground(GuiGraphics context, int mouseX, int mouseY, float delta) {
        super.renderBackground(context, mouseX, mouseY, delta);
        paintBackground(new Draw(context));
    }

    @Override
    public void render(GuiGraphics context, int mouseX, int mouseY, float delta) {
        super.render(context, mouseX, mouseY, delta);
        paint(new Draw(context));
    }
}
