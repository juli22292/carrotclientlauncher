package de.carrotclient.mod.compat;

import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.widget.ClickableWidget;
import net.minecraft.text.Text;

/** A widget that draws itself and reacts to a click; both methods differ between Minecraft versions. */
public abstract class ClickCard extends ClickableWidget {
    protected ClickCard(int x, int y, int width, int height, Text message) {
        super(x, y, width, height, message);
    }

    protected abstract void clicked();

    protected abstract void renderCard(DrawContext context, int mouseX, int mouseY, float delta);

    @Override
    protected void renderWidget(DrawContext context, int mouseX, int mouseY, float delta) {
        renderCard(context, mouseX, mouseY, delta);
    }

    @Override
    public void onClick(net.minecraft.client.gui.Click click, boolean doubled) {
        clicked();
    }
}
