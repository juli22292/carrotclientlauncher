package de.carrotclient.mod.compat;

import net.minecraft.network.chat.MutableComponent;
import net.minecraft.network.chat.TextComponent;
import net.minecraft.network.chat.TranslatableComponent;

/** Minecraft 1.16 to 1.18.2: texts have their own classes. */
public final class Texts {
    private Texts() {}

    public static MutableComponent translatable(String key, Object... args) {
        return new TranslatableComponent(key, args);
    }

    public static MutableComponent literal(String text) {
        return new TextComponent(text);
    }
}
