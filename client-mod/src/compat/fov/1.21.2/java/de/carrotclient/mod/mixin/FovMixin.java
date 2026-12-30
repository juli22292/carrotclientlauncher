package de.carrotclient.mod.mixin;

import de.carrotclient.mod.Zoom;
import net.minecraft.client.Camera;
import net.minecraft.client.renderer.GameRenderer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/** Minecraft 1.21.2 to 1.21.11: the field of view is a float. */
@Mixin(GameRenderer.class)
public class FovMixin {
    @Inject(method = "getFov", at = @At("RETURN"), cancellable = true)
    private void carrot$zoom(Camera camera, float delta, boolean changing, CallbackInfoReturnable<Float> info) {
        if (Zoom.active()) info.setReturnValue((float) Zoom.apply(info.getReturnValue()));
    }
}
