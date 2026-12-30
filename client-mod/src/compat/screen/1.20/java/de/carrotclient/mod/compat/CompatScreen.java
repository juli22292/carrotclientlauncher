package de.carrotclient.mod.compat;

import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

/** Minecraft 1.20 and 1.20.1: the screen draws its background from render(). */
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
    public void render(GuiGraphics context, int mouseX, int mouseY, float delta) {
        renderBackground(context);
        paintBackground(new Draw(context));
        super.render(context, mouseX, mouseY, delta);
        paint(new Draw(context));
    }
}
