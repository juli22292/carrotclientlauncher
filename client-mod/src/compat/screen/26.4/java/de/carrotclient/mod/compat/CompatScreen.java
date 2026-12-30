package de.carrotclient.mod.compat;

import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

/** Minecraft 26.4 and newer: the mouse position moved into GuiGraphicsExtractor. */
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
    public void extractBackground(GuiGraphicsExtractor context) {
        super.extractBackground(context);
        paintBackground(new Draw(context));
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor context) {
        super.extractRenderState(context);
        paint(new Draw(context));
    }
}
