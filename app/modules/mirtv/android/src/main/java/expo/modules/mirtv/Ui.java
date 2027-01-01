package expo.modules.mirtv;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.widget.SeekBar;
import android.widget.TextView;

/** Taslaktaki renkler ve ortak görünüm parçaları. */
final class Ui {
    static final int BG = 0xFF000000;
    static final int CARD = 0xF0121214;
    static final int CARD2 = 0xFF1C1C20;
    static final int INK = 0xFFF2F0EA;
    static final int MUTE = 0xFF9B988F;
    static final int ACCENT = 0xFFFFB23E;
    static final int ON_ACCENT = 0xFF231500;

    private Ui() { }

    static int dp(Context c, float value) {
        return Math.round(value * c.getResources().getDisplayMetrics().density);
    }

    static TextView text(Context c, String value, float size, int color) {
        TextView view = new TextView(c);
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(color);
        return view;
    }

    static GradientDrawable round(Context c, int color, float radius) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(color);
        shape.setCornerRadius(dp(c, radius));
        return shape;
    }

    /** Yuvarlak köşeli düğme; seçili olanı vurgu rengiyle gösterir. */
    static TextView pill(Context c, String label, boolean selected) {
        TextView view = text(c, label, 14, INK);
        view.setGravity(Gravity.CENTER);
        view.setTypeface(Typeface.DEFAULT_BOLD);
        view.setPadding(dp(c, 16), dp(c, 11), dp(c, 16), dp(c, 11));
        view.setClickable(true);
        view.setFocusable(true);
        select(view, selected);
        return view;
    }

    static void select(TextView pill, boolean selected) {
        pill.setBackground(round(pill.getContext(), selected ? ACCENT : CARD2, 28));
        pill.setTextColor(selected ? ON_ACCENT : INK);
    }

    static void tint(SeekBar bar) {
        bar.setProgressTintList(ColorStateList.valueOf(ACCENT));
        bar.setThumbTintList(ColorStateList.valueOf(ACCENT));
    }
}
