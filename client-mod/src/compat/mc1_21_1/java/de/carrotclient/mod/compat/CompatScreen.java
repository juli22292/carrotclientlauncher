package de.carrotclient.mod.compat;

import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.text.Text;

/** Draws the own background on top of the vanilla one (Minecraft 1.20.2 and newer). */
public abstract class CompatScreen extends Screen {
    protected CompatScreen(Text title) {
        super(title);
    }

    protected abstract void drawBackground(DrawContext context);

    @Override
    public void renderBackground(DrawContext context, int mouseX, int mouseY, float delta) {
        super.renderBackground(context, mouseX, mouseY, delta);
        drawBackground(context);
    }
}
