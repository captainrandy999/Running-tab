package ca.runningtab.widget;

/** Immutable widget palette used by the controls and every collection row. */
enum WidgetPalette {
    LIGHT("light", false, R.drawable.widget_background, R.drawable.widget_tab_idle, R.drawable.widget_tab_active, 0xff203348, 0xff536c7d, 0xff485e70, 0xffffffff),
    DARK("dark", true, R.drawable.widget_background_dark, R.drawable.widget_tab_dark_idle, R.drawable.widget_tab_dark_active, 0xffedf4fa, 0xffa9bccf, 0xffd0e0ed, 0xffffffff),
    FOREST("forest", false, R.drawable.widget_forest_panel, R.drawable.widget_forest_idle, R.drawable.widget_forest_active, 0xff263b31, 0xff486052, 0xff263b31, 0xff243e2d),
    CLAY("clay", false, R.drawable.widget_clay_panel, R.drawable.widget_clay_idle, R.drawable.widget_clay_active, 0xff492f29, 0xff694d44, 0xff492f29, 0xff54291e),
    OCEAN("ocean", true, R.drawable.widget_ocean_panel, R.drawable.widget_ocean_idle, R.drawable.widget_ocean_active, 0xffedfbff, 0xffbbd6de, 0xffedfbff, 0xff102f3b),
    PLUM("plum", true, R.drawable.widget_plum_panel, R.drawable.widget_plum_idle, R.drawable.widget_plum_active, 0xfffaefff, 0xffdfcbe5, 0xfffaefff, 0xff382244),
    GRAPHITE("graphite", true, R.drawable.widget_graphite_panel, R.drawable.widget_graphite_idle, R.drawable.widget_graphite_active, 0xfff3f5f8, 0xffc4cbd5, 0xfff3f5f8, 0xff252b34),
    EVERGREEN("evergreen", true, R.drawable.widget_evergreen_panel, R.drawable.widget_evergreen_idle, R.drawable.widget_evergreen_active, 0xffeffbf3, 0xffbcd9c9, 0xffeffbf3, 0xff17372a),
    EMBER("ember", true, R.drawable.widget_ember_panel, R.drawable.widget_ember_idle, R.drawable.widget_ember_active, 0xfffff1e8, 0xffe5c8b8, 0xfffff1e8, 0xff452619);

    final String id;
    final boolean dark;
    final int panel, idle, active, text, muted, secondary, activeText;

    WidgetPalette(String id, boolean dark, int panel, int idle, int active,
                  int text, int muted, int secondary, int activeText) {
        this.id = id; this.dark = dark; this.panel = panel; this.idle = idle; this.active = active;
        this.text = text; this.muted = muted; this.secondary = secondary; this.activeText = activeText;
    }

    // Keep these five heading inks in the same order as WidgetData.TODO_HEADINGS and app.css.
    private static final int[] TODO_DAY = {0xff805719, 0xff00706f, 0xff245c99, 0xff536477, 0xff70449a};
    private static final int[] TODO_NIGHT = {0xfff6cb82, 0xff76ddd1, 0xffa4ccff, 0xffacb9ca, 0xffdbb6fa};

    int todoHeadingColor(int group) {
        return (dark ? TODO_NIGHT : TODO_DAY)[group];
    }

    static WidgetPalette find(String key) {
        for (WidgetPalette p : values()) if (p.id.equals(key)) return p;
        return null;
    }

    static WidgetPalette resolve(String key, boolean darkFallback) {
        WidgetPalette match = find(key);
        return match == null ? (darkFallback ? DARK : LIGHT) : match;
    }

    WidgetPalette oppositeMode() { return dark ? LIGHT : DARK; }
    boolean usesLightActiveInk() { return activeText == 0xffffffff; }
}
