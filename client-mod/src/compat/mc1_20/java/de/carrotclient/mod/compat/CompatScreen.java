package de.carrotclient.mod.compat;

import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.text.Text;

/** Minecraft 1.20.1 draws the screen background from render(). */
public abstract class CompatScreen extends Screen {
    protected CompatScreen(Text title) {
        super(title);
    }

    protected abstract void drawBackground(DrawContext context);

    @Override
    public void render(DrawContext context, int mouseX, int mouseY, float delta) {
        renderBackground(context);
        drawBackground(context);
        super.render(context, mouseX, mouseY, delta);
    }
}
