package de.carrotclient.mod.mixin;

import de.carrotclient.mod.Zoom;
import net.minecraft.client.Camera;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/** Minecraft 26.1 and newer: the camera calculates the field of view. */
@Mixin(Camera.class)
public class FovMixin {
    @Inject(method = "calculateFov", at = @At("RETURN"), cancellable = true)
    private void carrot$zoom(float delta, CallbackInfoReturnable<Float> info) {
        if (Zoom.active()) info.setReturnValue((float) Zoom.apply(info.getReturnValue()));
    }
}
