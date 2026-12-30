package de.carrotclient.mod.mixin;

import com.mojang.blaze3d.platform.InputConstants;
import de.carrotclient.mod.CarrotClient;
import de.carrotclient.mod.CarrotKey;
import net.minecraft.client.KeyMapping;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Reports key presses to the keys of the mod, even when another binding uses the same key. */
@Mixin(KeyMapping.class)
public class KeyMappingMixin {
    @Inject(method = "click", at = @At("HEAD"))
    private static void carrot$click(InputConstants.Key key, CallbackInfo info) {
        if (CarrotClient.ready()) CarrotKey.click(key);
    }

    @Inject(method = "set", at = @At("HEAD"))
    private static void carrot$set(InputConstants.Key key, boolean down, CallbackInfo info) {
        if (CarrotClient.ready()) CarrotKey.set(key, down);
    }

    @Inject(method = "releaseAll", at = @At("HEAD"))
    private static void carrot$releaseAll(CallbackInfo info) {
        if (CarrotClient.ready()) CarrotKey.releaseAll();
    }
}
