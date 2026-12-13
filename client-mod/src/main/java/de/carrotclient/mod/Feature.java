package de.carrotclient.mod;

import java.util.function.Predicate;

/** A switchable feature shown in the Right Shift menu. */
public enum Feature {
    FULLBRIGHT("fullbright", c -> c.fullbright, (c, v) -> c.fullbright = v),
    HUNGER_OVERLAY("hungerOverlay", c -> c.hungerOverlay, (c, v) -> c.hungerOverlay = v),
    FOOD_PREVIEW("foodPreview", c -> c.foodPreview, (c, v) -> c.foodPreview = v),
    FPS_DISPLAY("fpsDisplay", c -> c.fpsDisplay, (c, v) -> c.fpsDisplay = v),
    COORDINATES("coordinates", c -> c.coordinates, (c, v) -> c.coordinates = v),
    ARMOR_HUD("armorHud", c -> c.armorHud, (c, v) -> c.armorHud = v),
    KEYSTROKES("keystrokes", c -> c.keystrokes, (c, v) -> c.keystrokes = v),
    TOGGLE_SPRINT("toggleSprint", c -> c.toggleSprint, (c, v) -> c.toggleSprint = v),
    ZOOM("zoom", c -> c.zoom, (c, v) -> c.zoom = v);

    public interface Setter { void set(CarrotConfig config, boolean value); }

    public final String id;
    private final Predicate<CarrotConfig> getter;
    private final Setter setter;

    Feature(String id, Predicate<CarrotConfig> getter, Setter setter) {
        this.id = id;
        this.getter = getter;
        this.setter = setter;
    }

    public boolean enabled() { return getter.test(CarrotConfig.get()); }

    public void set(boolean value) {
        setter.set(CarrotConfig.get(), value);
        CarrotConfig.get().save();
        if (this == FULLBRIGHT) Fullbright.apply();
    }

    public void toggle() { set(!enabled()); }

    public String translationKey() { return "carrotclient.feature." + id; }
}
