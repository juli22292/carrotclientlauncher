package de.carrotclient.mod.compat;

import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

/** Minecraft 26.1 to 26.3: screens extract their render state. */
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
    public void extractBackground(GuiGraphicsExtractor context, int mouseX, int mouseY, float delta) {
        super.extractBackground(context, mouseX, mouseY, delta);
        paintBackground(new Draw(context));
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor context, int mouseX, int mouseY, float delta) {
        super.extractRenderState(context, mouseX, mouseY, delta);
        paint(new Draw(context));
    }
}
