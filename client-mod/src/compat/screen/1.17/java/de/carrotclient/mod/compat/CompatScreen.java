package de.carrotclient.mod.compat;

import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

/** Minecraft 1.17 to 1.19.2: widgets describe themselves to the narrator. */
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
    public void render(PoseStack context, int mouseX, int mouseY, float delta) {
        renderBackground(context);
        paintBackground(new Draw(context));
        super.render(context, mouseX, mouseY, delta);
        paint(new Draw(context));
    }
}
