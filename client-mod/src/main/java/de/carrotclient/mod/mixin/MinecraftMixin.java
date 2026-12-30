package de.carrotclient.mod.mixin;

import de.carrotclient.mod.CarrotClient;
import net.minecraft.client.Minecraft;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** The first Fabric API builds for 1.16 have no tick event yet, so the tick comes from here in every version. */
@Mixin(Minecraft.class)
public class MinecraftMixin {
    @Inject(method = "tick", at = @At("RETURN"))
    private void carrot$tick(CallbackInfo info) {
        CarrotClient.tick((Minecraft) (Object) this);
    }
}
