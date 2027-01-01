package com.mirtv;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.TextUtils;
import android.text.style.ForegroundColorSpan;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.widget.BaseAdapter;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.function.Predicate;

/** Ana ekran, Kitaplık ve Listem sekmeleri. */
public class MainActivity extends Activity {
    private static final int PICK = 1;
    private static final int ACCESS = 2;
    private static final String[] TAB_ICONS = {"⌂", "✦", "▶", "★"};
    private static final String[] TAB_NAMES = {"Ana ekran", "Filmler", "Kitaplık", "Listem"};
    private static final String[] FILTERS = {"Tümü", "4K", "HDR"};

    private FrameLayout content;
    private LinearLayout nav;
    private int tab;
    private int filter;
    private List<Media.Video> videos = new ArrayList<>();
    private boolean loaded;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (state != null) {
            tab = state.getInt("tab");
            filter = state.getInt("filter");
        }
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Ui.BG);
        // Sistem çubuklarının payı kenar boşluğu olarak eklenir.
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            Insets bars = insets.getInsets(
                    WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return insets;
        });
        content = new FrameLayout(this);
        root.addView(content, new LinearLayout.LayoutParams(-1, 0, 1));
        nav = new LinearLayout(this);
        nav.setBackgroundColor(Ui.CARD);
        nav.setPadding(0, dp(8), 0, dp(8));
        root.addView(nav);
        setContentView(root);
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        state.putInt("tab", tab);
        state.putInt("filter", filter);
    }

    @Override
    protected void onResume() {
        super.onResume();
        show();
        reload();
    }

    private void reload() {
        if (!Media.hasAccess(this)) {
            videos = new ArrayList<>();
            loaded = false;
            return;
        }
        Media.WORK.execute(() -> {
            List<Media.Video> found = Media.videos(getApplicationContext());
            runOnUiThread(() -> {
                if (isDestroyed()) return;
                videos = found;
                loaded = true;
                show();
            });
        });
    }

    private void show() {
        buildNav();
        content.removeAllViews();
        content.addView(tab == 0 ? home() : tab == 1 ? films() : tab == 2 ? library() : myList());
    }

    private void buildNav() {
        nav.removeAllViews();
        for (int i = 0; i < TAB_NAMES.length; i++) {
            final int index = i;
            LinearLayout item = new LinearLayout(this);
            item.setOrientation(LinearLayout.VERTICAL);
            item.setGravity(Gravity.CENTER_HORIZONTAL);
            TextView icon = Ui.text(this, TAB_ICONS[i], 16, i == tab ? Ui.ON_ACCENT : Ui.MUTE);
            icon.setGravity(Gravity.CENTER);
            if (i == tab) icon.setBackground(Ui.round(this, Ui.ACCENT, 20));
            item.addView(icon, new LinearLayout.LayoutParams(dp(60), dp(30)));
            TextView label = Ui.text(this, TAB_NAMES[i], 12, i == tab ? Ui.INK : Ui.MUTE);
            label.setGravity(Gravity.CENTER);
            item.addView(label);
            item.setOnClickListener(v -> {
                tab = index;
                show();
            });
            nav.addView(item, new LinearLayout.LayoutParams(0, -2, 1));
        }
    }

    // ---- Sekmeler ----

    private View home() {
        ScrollView scroll = new ScrollView(this);
        LinearLayout column = column();
        scroll.addView(column);

        SpannableString name = new SpannableString("MirTV");
        name.setSpan(new ForegroundColorSpan(Ui.ACCENT), 3, 5, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        TextView logo = title("");
        logo.setText(name);
        column.addView(logo);

        List<Store.Item> recent = Store.recent(this);
        if (!recent.isEmpty()) {
            column.addView(heading("İzlemeye devam et"));
            LinearLayout row = new LinearLayout(this);
            for (Store.Item item : recent) {
                row.addView(card(item.uri, item.name, 220, 124, item.progress));
            }
            column.addView(sideways(row));
        }

        column.addView(heading("Ücretsiz filmler  ›"));
        column.getChildAt(column.getChildCount() - 1).setOnClickListener(v -> {
            tab = 1;
            show();
        });
        LinearLayout free = new LinearLayout(this);
        for (Films.Film film : Films.ALL) {
            free.addView(card(film.key(), film.title, 130, 150, -1));
        }
        column.addView(sideways(free));

        if (!Media.hasAccess(this)) {
            column.addView(accessCard());
        } else if (!videos.isEmpty()) {
            TextView all = heading("Telefonumdakiler  ›");
            all.setOnClickListener(v -> {
                tab = 2;
                show();
            });
            column.addView(all);
            LinearLayout row = new LinearLayout(this);
            for (Media.Video video : videos.subList(0, Math.min(15, videos.size()))) {
                row.addView(card(video.uri.toString(), video.name, 130, 150, -1));
            }
            column.addView(sideways(row));
        } else if (loaded) {
            column.addView(note("Telefonda video bulunamadı."));
        }

        column.addView(picker());
        return scroll;
    }

    private View films() {
        ScrollView scroll = new ScrollView(this);
        LinearLayout column = column();
        scroll.addView(column);
        column.addView(title("Filmler"));
        column.addView(note("Yasal olarak ücretsiz " + Films.ALL.length
                + " film. İnternetten izle ya da indirip internetsiz izle."));
        List<Films.Film> downloaded = new ArrayList<>();
        for (Films.Film film : Films.ALL) {
            if (Downloads.isDone(this, film.key())) downloaded.add(film);
        }
        if (!downloaded.isEmpty()) {
            column.addView(heading("İndirilenler"));
            for (Films.Film film : downloaded) addFilm(column, film);
        }
        String category = null;
        for (Films.Film film : Films.ALL) {
            if (!film.category.equals(category)) {
                category = film.category;
                column.addView(heading(category));
            }
            addFilm(column, film);
        }
        return scroll;
    }

    private void addFilm(LinearLayout column, Films.Film film) {
        Row row = new Row();
        row.bind(film.key(), film.title, film.details());
        column.addView(row.view);
    }

    private void openFilm(String key) {
        startActivity(new Intent(this, FilmActivity.class).putExtra("film", key));
    }

    private View library() {
        LinearLayout column = column();
        column.addView(title("Kitaplık"));

        LinearLayout chips = new LinearLayout(this);
        chips.setPadding(0, dp(12), 0, dp(8));
        for (int i = 0; i < FILTERS.length; i++) {
            final int index = i;
            TextView chip = Ui.pill(this, FILTERS[i], i == filter);
            chip.setOnClickListener(v -> {
                filter = index;
                show();
            });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-2, -2);
            lp.setMarginEnd(dp(8));
            chips.addView(chip, lp);
        }
        column.addView(chips);

        if (!Media.hasAccess(this)) {
            column.addView(accessCard());
            column.addView(picker());
            return column;
        }

        Predicate<Media.Video> wanted = filter == 1 ? Media.Video::is4k
                : filter == 2 ? v -> v.hdr : v -> true;
        List<Media.Video> shown = videos.stream().filter(wanted).toList();
        if (shown.isEmpty()) {
            column.addView(note(loaded ? "Bu bölümde video yok." : "Yükleniyor…"));
        }

        ListView list = new ListView(this);
        list.setDivider(null);
        list.setAdapter(new BaseAdapter() {
            @Override public int getCount() { return shown.size(); }
            @Override public Object getItem(int i) { return shown.get(i); }
            @Override public long getItemId(int i) { return i; }

            @Override
            public View getView(int i, View reuse, ViewGroup parent) {
                Row row = reuse != null ? (Row) reuse.getTag() : new Row();
                Media.Video v = shown.get(i);
                row.bind(v.uri.toString(), v.name, describe(v));
                return row.view;
            }
        });
        column.addView(list, new LinearLayout.LayoutParams(-1, 0, 1));
        column.addView(picker());
        return column;
    }

    private View myList() {
        ScrollView scroll = new ScrollView(this);
        LinearLayout column = column();
        scroll.addView(column);
        column.addView(title("Listem"));
        List<Store.Item> items = Store.list(this);
        if (items.isEmpty()) {
            column.addView(note("Bir videoya basılı tutup \"Listeme ekle\"yi seç."));
        }
        for (Store.Item item : items) {
            Row row = new Row();
            row.bind(item.uri, item.name, "");
            column.addView(row.view);
        }
        return scroll;
    }

    // ---- Parçalar ----

    /** Küçük resim, ad ve bilgi satırı. */
    private final class Row {
        final LinearLayout view = new LinearLayout(MainActivity.this);
        private final ImageView image = image();
        private final TextView name = Ui.text(MainActivity.this, "", 14, Ui.INK);
        private final TextView info = Ui.text(MainActivity.this, "", 12, Ui.MUTE);

        Row() {
            view.setGravity(Gravity.CENTER_VERTICAL);
            view.setPadding(0, dp(6), 0, dp(6));
            view.addView(image, new LinearLayout.LayoutParams(dp(120), dp(70)));
            LinearLayout text = new LinearLayout(MainActivity.this);
            text.setOrientation(LinearLayout.VERTICAL);
            text.setPadding(dp(12), 0, 0, 0);
            name.setMaxLines(2);
            name.setEllipsize(TextUtils.TruncateAt.END);
            text.addView(name);
            text.addView(info);
            view.addView(text, new LinearLayout.LayoutParams(0, -2, 1));
            view.setTag(this);
        }

        void bind(String key, String title, String details) {
            Media.thumbnail(image, picture(key));
            name.setText(title);
            info.setText(details);
            info.setVisibility(details.isEmpty() ? View.GONE : View.VISIBLE);
            open(view, key, title);
        }
    }

    /** Kayıt anahtarından kapak adresi: filmde archive.org görseli, dosyada kendisi. */
    private static Uri picture(String key) {
        Films.Film film = Films.byKey(key);
        return Uri.parse(film != null ? film.cover() : key);
    }

    private View card(String key, String name, int width, int height, int progress) {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        ImageView image = image();
        Media.thumbnail(image, picture(key));
        box.addView(image, new LinearLayout.LayoutParams(dp(width), dp(height)));
        if (progress >= 0) {
            ProgressBar bar = new ProgressBar(this, null,
                    android.R.attr.progressBarStyleHorizontal);
            bar.setMax(1000);
            bar.setProgress(progress);
            bar.setProgressTintList(android.content.res.ColorStateList.valueOf(Ui.ACCENT));
            box.addView(bar, new LinearLayout.LayoutParams(dp(width), -2));
        }
        TextView label = Ui.text(this, name, 12, Ui.MUTE);
        label.setSingleLine(true);
        label.setEllipsize(TextUtils.TruncateAt.END);
        box.addView(label, new LinearLayout.LayoutParams(dp(width), -2));
        box.setPadding(0, 0, dp(10), 0);
        open(box, key, name);
        return box;
    }

    /** Dokununca oynatır, basılı tutunca listeye ekler ya da çıkarır. */
    private void open(View view, String key, String name) {
        view.setOnClickListener(v -> {
            if (Films.byKey(key) != null) openFilm(key);
            else play(Uri.parse(key));
        });
        view.setOnLongClickListener(v -> {
            boolean saved = Store.inList(this, key);
            new AlertDialog.Builder(this)
                    .setTitle(name)
                    .setItems(new String[]{saved ? "Listemden çıkar" : "Listeme ekle"},
                            (d, which) -> {
                                Store.toggleList(this, key, name);
                                show();
                            })
                    .show();
            return true;
        });
        // ListView satırlarında dokunmanın çalışması için alt parçalar odak almamalı.
        view.setFocusable(false);
    }

    private ImageView image() {
        ImageView image = new ImageView(this);
        image.setScaleType(ImageView.ScaleType.CENTER_CROP);
        image.setBackground(Ui.round(this, Ui.CARD2, 14));
        image.setClipToOutline(true);
        return image;
    }

    private View accessCard() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setBackground(Ui.round(this, Ui.CARD2, 14));
        box.setPadding(dp(16), dp(16), dp(16), dp(16));
        box.addView(Ui.text(this,
                "Telefonundaki videoları burada göstermek için izin gerekiyor.", 14, Ui.INK));
        TextView allow = Ui.pill(this, "İzin ver", true);
        allow.setOnClickListener(v -> requestPermissions(new String[]{
                Manifest.permission.READ_MEDIA_VIDEO,
                Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED}, ACCESS));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
        lp.topMargin = dp(12);
        box.addView(allow, lp);
        LinearLayout.LayoutParams outer = new LinearLayout.LayoutParams(-1, -2);
        outer.topMargin = dp(20);
        box.setLayoutParams(outer);
        return box;
    }

    private View picker() {
        TextView pick = Ui.pill(this, "Dosyalardan video seç", false);
        pick.setOnClickListener(v -> startActivityForResult(
                new Intent(Intent.ACTION_OPEN_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("video/*"), PICK));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
        lp.topMargin = dp(16);
        pick.setLayoutParams(lp);
        return pick;
    }

    private LinearLayout column() {
        LinearLayout column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        column.setPadding(dp(18), dp(16), dp(18), dp(12));
        return column;
    }

    private TextView title(String value) {
        TextView view = Ui.text(this, value, 30, Ui.INK);
        view.setTypeface(Typeface.DEFAULT_BOLD);
        return view;
    }

    private TextView heading(String value) {
        TextView view = Ui.text(this, value, 17, Ui.INK);
        view.setTypeface(Typeface.DEFAULT_BOLD);
        view.setPadding(0, dp(22), 0, dp(10));
        return view;
    }

    private TextView note(String value) {
        TextView view = Ui.text(this, value, 14, Ui.MUTE);
        view.setPadding(0, dp(24), 0, 0);
        return view;
    }

    private HorizontalScrollView sideways(View row) {
        HorizontalScrollView scroll = new HorizontalScrollView(this);
        scroll.setHorizontalScrollBarEnabled(false);
        scroll.addView(row);
        return scroll;
    }

    private static String describe(Media.Video v) {
        long s = v.durationMs / 1000;
        String length = s >= 60 ? (s / 60) + " dk" : s + " sn";
        String quality = v.is4k() ? "4K" : Math.min(v.width, v.height) + "p";
        String size = v.size >= 1_000_000_000L
                ? String.format(Locale.getDefault(), "%.1f GB", v.size / 1e9)
                : (v.size / 1_000_000) + " MB";
        return length + " · " + quality + (v.hdr ? " HDR" : "") + " · " + size;
    }

    private int dp(float value) {
        return Ui.dp(this, value);
    }

    // ---- Olaylar ----

    private void play(Uri uri) {
        startActivity(new Intent(this, PlayerActivity.class)
                .setData(uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
    }

    @Override
    public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        if (request != ACCESS) return;
        if (Media.hasAccess(this)) {
            show();
            reload();
        } else if (!shouldShowRequestPermissionRationale(Manifest.permission.READ_MEDIA_VIDEO)) {
            // Sistem artık sormuyorsa izin uygulama ayarlarından verilebilir.
            startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.parse("package:" + getPackageName())));
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request != PICK || result != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        // Uygulama kapansa da "devam et" çalışsın diye okuma izni saklanır.
        getContentResolver().takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
        play(uri);
    }
}
