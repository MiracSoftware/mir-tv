package com.mirtv;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.WindowInsets;
import android.widget.HorizontalScrollView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Film sayfası: bilgiler, kalite seçimi, oynat ve listeye ekle. */
public class FilmActivity extends Activity {
    private Films.Film film;
    private final List<Films.Quality> qualities = new ArrayList<>();
    private int selected;
    private LinearLayout chips;
    private TextView play;
    private TextView save;
    private TextView download;
    private final Handler ticker = new Handler(Looper.getMainLooper());
    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            showDownload();
            ticker.postDelayed(this, 1000);
        }
    };

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        film = Films.byKey(getIntent().getStringExtra("film"));
        if (film == null) {
            finish();
            return;
        }
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Ui.BG);
        scroll.setOnApplyWindowInsetsListener((v, insets) -> {
            Insets bars = insets.getInsets(
                    WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return insets;
        });
        LinearLayout column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        column.setPadding(dp(18), dp(12), dp(18), dp(24));
        scroll.addView(column);

        ImageView cover = new ImageView(this);
        cover.setScaleType(ImageView.ScaleType.FIT_CENTER);
        Media.thumbnail(cover, Uri.parse(film.cover()));
        column.addView(cover, new LinearLayout.LayoutParams(-1, dp(220)));

        TextView title = Ui.text(this, film.title, 30, Ui.INK);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setGravity(Gravity.CENTER);
        title.setPadding(0, dp(14), 0, dp(4));
        column.addView(title);
        TextView details = Ui.text(this, film.details(), 13, Ui.MUTE);
        details.setGravity(Gravity.CENTER);
        column.addView(details);
        TextView about = Ui.text(this, film.about, 15, Ui.INK);
        about.setPadding(0, dp(14), 0, dp(14));
        column.addView(about);

        chips = new LinearLayout(this);
        HorizontalScrollView sideways = new HorizontalScrollView(this);
        sideways.addView(chips);
        column.addView(sideways);

        play = Ui.pill(this, "Kalite seçenekleri yükleniyor…", true);
        play.setOnClickListener(v -> start());
        column.addView(play, spaced());
        download = Ui.pill(this, "", false);
        download.setOnClickListener(v -> onDownload());
        column.addView(download, spaced());
        save = Ui.pill(this, "", false);
        save.setOnClickListener(v -> {
            Store.toggleList(this, film.key(), film.title);
            showSaved();
        });
        column.addView(save, spaced());
        column.addView(Ui.text(this, "Kaynak: Internet Archive (archive.org)", 12, Ui.MUTE),
                spaced());
        showSaved();
        setContentView(scroll);
        load();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (film != null) ticker.post(tick);
    }

    @Override
    protected void onPause() {
        ticker.removeCallbacks(tick);
        super.onPause();
    }

    private void showDownload() {
        Downloads.State state = Downloads.state(this, film.key());
        if (state == null) {
            download.setText("⬇ İndir");
        } else if (state.done) {
            download.setText("✓ İndirildi · Sil");
        } else if (state.failed) {
            download.setText("İndirilemedi · Tekrar dene");
        } else {
            download.setText("İndiriliyor %" + state.percent + " · İptal");
        }
        if (Downloads.isDone(this, film.key())) {
            play.setText("▶ Oynat (indirilen)");
        } else if (!qualities.isEmpty()) {
            play.setText("▶ Oynat");
        }
    }

    private void onDownload() {
        Downloads.State state = Downloads.state(this, film.key());
        if (state != null && state.done) {
            new AlertDialog.Builder(this)
                    .setMessage("İndirilen film telefondan silinsin mi?")
                    .setPositiveButton("Sil", (dialog, which) -> {
                        Downloads.remove(this, film.key());
                        showDownload();
                    })
                    .setNegativeButton("Vazgeç", null)
                    .show();
            return;
        }
        if (state != null) {
            Downloads.remove(this, film.key());
            if (!state.failed) {
                showDownload();
                return;
            }
        }
        if (qualities.isEmpty()) {
            Toast.makeText(this, "Kalite seçenekleri henüz yüklenmedi", Toast.LENGTH_SHORT).show();
            return;
        }
        try {
            Downloads.start(this, film, qualities.get(selected));
        } catch (RuntimeException e) {
            Toast.makeText(this, "İndirme başlatılamadı", Toast.LENGTH_LONG).show();
        }
        showDownload();
    }

    private void load() {
        // Ayrı iş parçacığı: kapak indirmelerinin arkasında sıra beklemesin.
        new Thread(() -> {
            List<Films.Quality> found = Films.qualities(film);
            runOnUiThread(() -> {
                if (isDestroyed()) return;
                qualities.clear();
                qualities.addAll(found);
                // Liste büyükten küçüğe sıralı: varsayılan en yüksek sürüm.
                selected = 0;
                showQualities();
            });
        }).start();
    }

    private void showQualities() {
        chips.removeAllViews();
        if (qualities.isEmpty()) {
            play.setText("Bağlanılamadı. Tekrar dene");
            return;
        }
        play.setText("▶ Oynat");
        for (int i = 0; i < qualities.size(); i++) {
            final int index = i;
            Films.Quality q = qualities.get(i);
            String size = q.size >= 1_000_000_000L
                    ? String.format(Locale.getDefault(), "%.1f GB", q.size / 1e9)
                    : (q.size / 1_000_000) + " MB";
            TextView chip = Ui.pill(this, q.label + " · " + size, i == selected);
            chip.setOnClickListener(v -> {
                selected = index;
                showQualities();
            });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-2, -2);
            lp.setMarginEnd(dp(8));
            chips.addView(chip, lp);
        }
    }

    private void start() {
        if (Downloads.isDone(this, film.key())) {
            startActivity(new Intent(this, PlayerActivity.class)
                    .setData(Downloads.file(this, film.key()))
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    .putExtra("key", film.key())
                    .putExtra("title", film.title));
            return;
        }
        if (qualities.isEmpty()) {
            play.setText("Kalite seçenekleri yükleniyor…");
            load();
            return;
        }
        ArrayList<String> labels = new ArrayList<>();
        ArrayList<String> urls = new ArrayList<>();
        for (Films.Quality q : qualities) {
            labels.add(q.label);
            urls.add(q.url);
        }
        try {
            startActivity(new Intent(this, PlayerActivity.class)
                    .setData(Uri.parse(urls.get(selected)))
                    .putExtra("key", film.key())
                    .putExtra("title", film.title)
                    .putStringArrayListExtra("labels", labels)
                    .putStringArrayListExtra("urls", urls)
                    .putExtra("quality", selected));
        } catch (RuntimeException e) {
            Toast.makeText(this, "Oynatıcı açılamadı", Toast.LENGTH_LONG).show();
        }
    }

    private void showSaved() {
        save.setText(Store.inList(this, film.key()) ? "★ Listemde" : "☆ Listeme ekle");
    }

    private LinearLayout.LayoutParams spaced() {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
        lp.topMargin = dp(12);
        return lp;
    }

    private int dp(float value) {
        return Ui.dp(this, value);
    }
}
