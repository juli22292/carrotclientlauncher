package de.carrotclient.mod.compat;

import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.narration.NarratedElementType;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;

/** A widget that draws itself and reacts to a click. */
public abstract class ClickCard extends AbstractWidget {
    protected ClickCard(int x, int y, int width, int height, Component message) {
        super(x, y, width, height, message);
    }

    protected abstract void clicked();

    protected abstract void paint(Draw draw, boolean hovered);

    protected abstract Component narration();

    @Override
    protected void extractWidgetRenderState(GuiGraphicsExtractor context, int mouseX, int mouseY, float delta) {
        paint(new Draw(context), isHovered);
    }

    @Override
    public void onClick(MouseButtonEvent event, boolean doubled) {
        clicked();
    }

    @Override
    protected void updateWidgetNarration(NarrationElementOutput output) {
        output.add(NarratedElementType.TITLE, narration());
    }
}
