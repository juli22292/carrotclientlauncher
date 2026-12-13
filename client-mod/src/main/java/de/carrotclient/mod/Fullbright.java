package de.carrotclient.mod;

import de.carrotclient.mod.mixin.SimpleOptionAccessor;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.option.SimpleOption;

/** Raises the gamma option beyond the vanilla slider while Fullbright is on. */
public final class Fullbright {
    private static final double BRIGHT = 16.0;
    private static Double original;

    private Fullbright() {}

    @SuppressWarnings("unchecked")
    private static SimpleOptionAccessor<Double> gamma() {
        MinecraftClient client = MinecraftClient.getInstance();
        if (client == null || client.options == null) return null;
        SimpleOption<Double> option = client.options.getGamma();
        return (SimpleOptionAccessor<Double>) (Object) option;
    }

    public static void apply() {
        SimpleOptionAccessor<Double> gamma = gamma();
        if (gamma == null) return;
        if (Feature.FULLBRIGHT.enabled()) {
            if (original == null) original = Math.min(1.0, gamma.carrot$getValue());
            gamma.carrot$setValue(BRIGHT);
        } else if (original != null) {
            gamma.carrot$setValue(original);
            original = null;
        }
    }

    /** Called before options.txt is written so the file keeps a valid vanilla gamma value. */
    public static void beforeSave() {
        SimpleOptionAccessor<Double> gamma = gamma();
        if (gamma != null && original != null) gamma.carrot$setValue(original);
    }

    public static void afterSave() {
        SimpleOptionAccessor<Double> gamma = gamma();
        if (gamma != null && original != null) gamma.carrot$setValue(BRIGHT);
    }
}
