package de.carrotclient.mod.compat;

import net.minecraft.client.Minecraft;
import net.minecraft.core.BlockPos;

/** Minecraft 1.21.11 to 26.3. */
public final class Biomes {
    private Biomes() {}

    /** Name of the biome at a position, for example "dark forest". */
    public static String name(Minecraft client, BlockPos pos) {
        return client.level.getBiome(pos).unwrapKey().map(key -> key.identifier().getPath().replace('_', ' ')).orElse("?");
    }
}
