package de.carrotclient.mod.compat;

import net.minecraft.client.Minecraft;
import net.minecraft.core.BlockPos;

/** Minecraft 26.4 and newer: biomes are looked up by coordinates. */
public final class Biomes {
    private Biomes() {}

    /** Name of the biome at a position, for example "dark forest". */
    public static String name(Minecraft client, BlockPos pos) {
        return client.level.getBiome(pos.getX(), pos.getY(), pos.getZ()).unwrapKey().map(key -> key.identifier().getPath().replace('_', ' ')).orElse("?");
    }
}
