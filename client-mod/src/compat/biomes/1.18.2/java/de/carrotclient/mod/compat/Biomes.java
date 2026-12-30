package de.carrotclient.mod.compat;

import net.minecraft.client.Minecraft;
import net.minecraft.core.BlockPos;

/** Minecraft 1.18.2 to 1.21.10: biomes know their key. */
public final class Biomes {
    private Biomes() {}

    /** Name of the biome at a position, for example "dark forest". */
    public static String name(Minecraft client, BlockPos pos) {
        return client.level.getBiome(pos).unwrapKey().map(key -> key.location().getPath().replace('_', ' ')).orElse("?");
    }
}
