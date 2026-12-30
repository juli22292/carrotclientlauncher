package de.carrotclient.mod.compat;

import de.carrotclient.mod.mixin.OptionInstanceAccessor;
import net.minecraft.client.Minecraft;
import net.minecraft.client.OptionInstance;

/** Minecraft 1.19 and newer: brightness is an option that only accepts slider values, so the field is set directly. */
public final class Gamma {
    private Gamma() {}

    @SuppressWarnings("unchecked")
    private static OptionInstanceAccessor<Double> option() {
        OptionInstance<Double> option = Minecraft.getInstance().options.gamma();
        return (OptionInstanceAccessor<Double>) (Object) option;
    }

    public static double get() {
        return option().carrot$getValue();
    }

    public static void set(double value) {
        option().carrot$setValue(value);
    }
}
