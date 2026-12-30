package de.carrotclient.mod.compat;

import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;

/** Minecraft 1.19 and newer: texts come from factory methods. */
public final class Texts {
    private Texts() {}

    public static MutableComponent translatable(String key, Object... args) {
        return Component.translatable(key, args);
    }

    public static MutableComponent literal(String text) {
        return Component.literal(text);
    }
}
