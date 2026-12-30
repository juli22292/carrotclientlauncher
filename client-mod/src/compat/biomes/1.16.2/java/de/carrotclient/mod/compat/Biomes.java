package de.carrotclient.mod.compat;

import net.minecraft.client.Minecraft;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Registry;
import net.minecraft.resources.ResourceLocation;

/** Minecraft 1.16.2 to 1.18.1: the name comes from the biome registry. */
public final class Biomes {
    private Biomes() {}

    /** Name of the biome at a position, for example "dark forest". */
    public static String name(Minecraft client, BlockPos pos) {
        ResourceLocation id = client.level.registryAccess().registryOrThrow(Registry.BIOME_REGISTRY).getKey(client.level.getBiome(pos));
        return id == null ? "?" : id.getPath().replace('_', ' ');
    }
}
