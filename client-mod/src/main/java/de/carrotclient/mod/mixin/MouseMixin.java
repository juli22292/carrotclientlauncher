package de.carrotclient.mod.mixin;

import de.carrotclient.mod.Zoom;
import net.minecraft.client.MouseHandler;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** While zooming, the mouse wheel changes the zoom strength instead of the hotbar slot. */
@Mixin(MouseHandler.class)
public class MouseMixin {
    @Inject(method = "onScroll", at = @At("HEAD"), cancellable = true)
    private void carrot$zoomScroll(long window, double horizontal, double vertical, CallbackInfo info) {
        if (Zoom.active() && vertical != 0) {
            Zoom.scroll(vertical);
            info.cancel();
        }
    }
}
