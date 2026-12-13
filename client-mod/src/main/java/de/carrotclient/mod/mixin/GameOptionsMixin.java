package de.carrotclient.mod.mixin;

import de.carrotclient.mod.Fullbright;
import net.minecraft.client.option.GameOptions;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Keeps a valid gamma value in options.txt while Fullbright is active. */
@Mixin(GameOptions.class)
public class GameOptionsMixin {
    @Inject(method = "write", at = @At("HEAD"))
    private void carrot$beforeWrite(CallbackInfo info) {
        Fullbright.beforeSave();
    }

    @Inject(method = "write", at = @At("RETURN"))
    private void carrot$afterWrite(CallbackInfo info) {
        Fullbright.afterSave();
    }
}
