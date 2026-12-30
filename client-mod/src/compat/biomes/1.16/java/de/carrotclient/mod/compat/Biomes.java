package de.carrotclient.mod.compat;

import net.minecraft.client.Minecraft;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Registry;
import net.minecraft.resources.ResourceLocation;

/** Minecraft 1.16 and 1.16.1: biomes are in a fixed registry. */
public final class Biomes {
    private Biomes() {}

    /** Name of the biome at a position, for example "dark forest". */
    public static String name(Minecraft client, BlockPos pos) {
        ResourceLocation id = Registry.BIOME.getKey(client.level.getBiome(pos));
        return id == null ? "?" : id.getPath().replace('_', ' ');
    }
}
