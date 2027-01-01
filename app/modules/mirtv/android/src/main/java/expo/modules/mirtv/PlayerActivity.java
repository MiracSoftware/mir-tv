package expo.modules.mirtv;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.ColorMatrix;
import android.graphics.ColorMatrixColorFilter;
import android.graphics.Paint;
import android.graphics.SurfaceTexture;
import android.media.AudioAttributes;
import android.media.MediaFormat;
import android.media.MediaMetadataRetriever;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.OpenableColumns;
import android.util.Log;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.Surface;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.view.TextureView;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.SeekBar;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Locale;

/**
 * Oynatıcı. Normal (SDR) videolar TextureView üzerinde renk matrisiyle işlenir;
 * HDR videolar bozulmasın diye SurfaceView ile olduğu gibi gösterilir.
 */
public class PlayerActivity extends Activity {
    private static final String TAG = "MirTV";
    private static final String[] PRESET_NAMES = {"Orijinal", "Sinema", "Canlı"};
    /** doygunluk, kontrast, parlaklık (yüzde). */
    private static final int[][] PRESETS = {{100, 100, 100}, {125, 112, 102}, {160, 118, 108}};
    private static final String[] KEYS = {"saturation", "contrast", "brightness"};
    private static final String[] LABELS = {"Doygunluk", "Kontrast", "Parlaklık"};
    private static final int[] MIN = {50, 100, 80};
    private static final int[] MAX = {200, 150, 140};

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final int[] values = {100, 100, 100};
    private final SeekBar[] sliders = new SeekBar[3];
    private final TextView[] sliderLabels = new TextView[3];
    private final TextView[] presetButtons = new TextView[3];

    private Uri uri;
    private String name = "Video";
    private boolean hdr;
    private MediaPlayer player;
    private boolean prepared;
    private boolean playWhenReady = true;
    private int videoWidth, videoHeight;

    private FrameLayout root;
    private View videoView;
    private Surface surface;
    private LinearLayout controls;
    private LinearLayout panel;
    private TextView playButton;
    private TextView time;
    private SeekBar position;

    /** "Devam et" anahtarı: dosyada adresi, filmde "film:..." (kalite değişse de aynı kalır). */
    private String key;
    private ArrayList<String> labels, urls;
    private int quality;
    /** Kalite değişince kalınan yer; yoksa -1. */
    private int resumeMs = -1;
    private int startPermille;
    private float speed = 1f;
    private TextView speedButton;
    private TextView qualityButton;
    private TextView status;
    private static final float[] SPEEDS = {0.5f, 0.75f, 1f, 1.25f, 1.5f, 2f};

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            updatePosition();
            handler.postDelayed(this, 500);
        }
    };

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        uri = getIntent().getData();
        if (uri == null) {
            finish();
            return;
        }
        SharedPreferences prefs = getSharedPreferences("image", MODE_PRIVATE);
        for (int i = 0; i < 3; i++) values[i] = prefs.getInt(KEYS[i], 100);
        int preset = getIntent().getIntExtra("test_preset", -1);
        if (preset >= 0 && preset < PRESETS.length) {
            System.arraycopy(PRESETS[preset], 0, values, 0, 3);
        }
        urls = getIntent().getStringArrayListExtra("urls");
        labels = getIntent().getStringArrayListExtra("labels");
        quality = getIntent().getIntExtra("quality", 0);
        // Anahtar kalite değişse de, indirilen dosyadan oynatılsa da aynı kalır.
        String given = getIntent().getStringExtra("key");
        key = given != null ? given : uri.toString();
        startPermille = getIntent().getIntExtra("startPermille", 0);
        readInfo();
        buildViews();
        openPlayer();
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    private void readInfo() {
        String title = getIntent().getStringExtra("title");
        if (title != null) name = title;
        // İnternetteki filmler SDR; bilgileri ağdan okumaya gerek yok.
        if (urls != null) return;
        try (Cursor c = getContentResolver().query(uri,
                new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (title == null && c != null && c.moveToFirst()) name = c.getString(0);
        } catch (RuntimeException e) {
            Log.w(TAG, "ad okunamadı", e);
        }
        try (MediaMetadataRetriever info = new MediaMetadataRetriever()) {
            info.setDataSource(this, uri);
            String transfer = info.extractMetadata(
                    MediaMetadataRetriever.METADATA_KEY_COLOR_TRANSFER);
            if (transfer != null) {
                int value = Integer.parseInt(transfer);
                hdr = value == MediaFormat.COLOR_TRANSFER_ST2084
                        || value == MediaFormat.COLOR_TRANSFER_HLG;
            }
        } catch (Exception e) {
            Log.w(TAG, "video bilgisi okunamadı", e);
        }
        Log.i(TAG, "hdr=" + hdr);
    }

    private void buildViews() {
        root = new FrameLayout(this);
        root.setBackgroundColor(Ui.BG);

        if (hdr) {
            getWindow().setColorMode(ActivityInfo.COLOR_MODE_HDR);
            SurfaceView view = new SurfaceView(this);
            view.getHolder().addCallback(new SurfaceHolder.Callback() {
                @Override public void surfaceCreated(SurfaceHolder h) { attach(h.getSurface()); }
                @Override public void surfaceChanged(SurfaceHolder h, int f, int w, int t) { }
                @Override public void surfaceDestroyed(SurfaceHolder h) { attach(null); }
            });
            videoView = view;
        } else {
            TextureView view = new TextureView(this);
            view.setSurfaceTextureListener(new TextureView.SurfaceTextureListener() {
                @Override public void onSurfaceTextureAvailable(SurfaceTexture t, int w, int h) {
                    attach(new Surface(t));
                }
                @Override public void onSurfaceTextureSizeChanged(SurfaceTexture t, int w, int h) { }
                @Override public boolean onSurfaceTextureDestroyed(SurfaceTexture t) {
                    attach(null);
                    return true;
                }
                @Override public void onSurfaceTextureUpdated(SurfaceTexture t) { }
            });
            videoView = view;
        }
        root.addView(videoView, new FrameLayout.LayoutParams(-1, -1, Gravity.CENTER));
        root.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> {
            if (r - l != or - ol || b - t != ob - ot) v.post(this::fitVideo);
        });
        root.setOnClickListener(v -> toggleControls());

        controls = new LinearLayout(this);
        controls.setOrientation(LinearLayout.VERTICAL);
        int pad = Ui.dp(this, 16);
        controls.setPadding(pad, pad, pad, pad);
        controls.setBackgroundColor(0x99000000);
        controls.setClickable(true);

        position = new SeekBar(this);
        position.setMax(1000);
        Ui.tint(position);
        position.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override public void onProgressChanged(SeekBar s, int p, boolean fromUser) {
                if (fromUser && prepared) {
                    player.seekTo((long) player.getDuration() * p / 1000, MediaPlayer.SEEK_CLOSEST);
                }
            }
            @Override public void onStartTrackingTouch(SeekBar s) { }
            @Override public void onStopTrackingTouch(SeekBar s) { }
        });
        controls.addView(position);

        LinearLayout buttons = new LinearLayout(this);
        buttons.setGravity(Gravity.CENTER_VERTICAL);
        playButton = Ui.pill(this, "❚❚", true);
        playButton.setOnClickListener(v -> togglePlay());
        buttons.addView(playButton);
        time = Ui.text(this, "", 13, Ui.INK);
        time.setPadding(Ui.dp(this, 8), 0, 0, 0);
        buttons.addView(time, new LinearLayout.LayoutParams(0, -2, 1));
        speedButton = Ui.pill(this, "1x", false);
        speedButton.setOnClickListener(v -> chooseSpeed());
        buttons.addView(compact(speedButton));
        if (urls != null) {
            qualityButton = Ui.pill(this, labels.get(quality), false);
            qualityButton.setOnClickListener(v -> chooseQuality());
            buttons.addView(compact(qualityButton));
        }
        TextView image = Ui.pill(this, "Görüntü", false);
        image.setOnClickListener(v ->
                panel.setVisibility(panel.getVisibility() == View.VISIBLE ? View.GONE : View.VISIBLE));
        buttons.addView(image);
        controls.addView(buttons);

        panel = buildPanel();
        panel.setVisibility(View.GONE);

        root.addView(controls, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));
        root.addView(panel);
        status = Ui.text(this, "Yükleniyor…", 15, Ui.INK);
        status.setShadowLayer(8, 0, 0, Ui.BG);
        root.addView(status, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));
        setContentView(root);
        placePanel();

        WindowInsetsController bars = getWindow().getInsetsController();
        bars.setSystemBarsBehavior(
                WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.hide(WindowInsets.Type.systemBars());
        applyImage();
    }

    private LinearLayout buildPanel() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setBackground(Ui.round(this, Ui.CARD, 20));
        box.setClickable(true);
        int pad = Ui.dp(this, 16);
        box.setPadding(pad, pad, pad, pad);

        if (hdr) {
            box.addView(Ui.text(this,
                    "HDR video: bozulmasın diye olduğu gibi HDR oynatılıyor.", 14, Ui.INK));
            return box;
        }

        LinearLayout presets = new LinearLayout(this);
        for (int i = 0; i < PRESETS.length; i++) {
            final int[] preset = PRESETS[i];
            presetButtons[i] = Ui.pill(this, PRESET_NAMES[i], false);
            presetButtons[i].setOnClickListener(v -> {
                System.arraycopy(preset, 0, values, 0, 3);
                for (int k = 0; k < 3; k++) sliders[k].setProgress(values[k]);
                saveImage();
                applyImage();
            });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, -2, 1);
            lp.setMarginEnd(Ui.dp(this, 6));
            presets.addView(presetButtons[i], lp);
        }
        box.addView(presets);

        for (int i = 0; i < 3; i++) {
            final int index = i;
            sliderLabels[i] = Ui.text(this, "", 13, Ui.INK);
            sliderLabels[i].setPadding(0, Ui.dp(this, 8), 0, 0);
            box.addView(sliderLabels[i]);
            sliders[i] = new SeekBar(this);
            sliders[i].setMin(MIN[i]);
            sliders[i].setMax(MAX[i]);
            sliders[i].setProgress(values[i]);
            Ui.tint(sliders[i]);
            sliders[i].setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
                @Override public void onProgressChanged(SeekBar s, int p, boolean fromUser) {
                    if (!fromUser) return;
                    values[index] = p;
                    applyImage();
                }
                @Override public void onStartTrackingTouch(SeekBar s) { }
                @Override public void onStopTrackingTouch(SeekBar s) { saveImage(); }
            });
            box.addView(sliders[i]);
        }

        TextView compare = Ui.pill(this, "Basılı tut: orijinali gör", false);
        compare.setOnTouchListener((v, event) -> {
            if (event.getAction() == MotionEvent.ACTION_DOWN) {
                setFilter(null);
            } else if (event.getAction() == MotionEvent.ACTION_UP
                    || event.getAction() == MotionEvent.ACTION_CANCEL) {
                applyImage();
            }
            return true;
        });
        box.addView(compare);
        return box;
    }

    /** Dikeyde panel kumandaların üstünde, yatayda sağ kenarda durur. */
    private void placePanel() {
        boolean land = getResources().getConfiguration().orientation
                == Configuration.ORIENTATION_LANDSCAPE;
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                land ? Ui.dp(this, 320) : -1, -2,
                land ? Gravity.TOP | Gravity.END : Gravity.BOTTOM);
        int m = Ui.dp(this, 8);
        lp.setMargins(m, m, m, land ? m : Ui.dp(this, 128));
        panel.setLayoutParams(lp);
    }

    private void applyImage() {
        if (hdr) return;
        ColorMatrix matrix = new ColorMatrix();
        matrix.setSaturation(values[0] / 100f);
        float contrast = values[1] / 100f;
        float shift = 127.5f * (1 - contrast);
        matrix.postConcat(new ColorMatrix(new float[]{
                contrast, 0, 0, 0, shift,
                0, contrast, 0, 0, shift,
                0, 0, contrast, 0, shift,
                0, 0, 0, 1, 0}));
        ColorMatrix brightness = new ColorMatrix();
        float b = values[2] / 100f;
        brightness.setScale(b, b, b, 1);
        matrix.postConcat(brightness);

        boolean original = values[0] == 100 && values[1] == 100 && values[2] == 100;
        setFilter(original ? null : matrix);

        for (int i = 0; i < 3; i++) {
            sliderLabels[i].setText(LABELS[i] + "  %" + values[i]);
            Ui.select(presetButtons[i], java.util.Arrays.equals(values, PRESETS[i]));
        }
        Log.i(TAG, "görüntü=" + values[0] + "," + values[1] + "," + values[2]);
    }

    private void setFilter(ColorMatrix matrix) {
        if (!(videoView instanceof TextureView)) return;
        Paint paint = new Paint();
        if (matrix != null) paint.setColorFilter(new ColorMatrixColorFilter(matrix));
        ((TextureView) videoView).setLayerPaint(paint);
        videoView.invalidate();
    }

    private void saveImage() {
        SharedPreferences.Editor edit = getSharedPreferences("image", MODE_PRIVATE).edit();
        for (int i = 0; i < 3; i++) edit.putInt(KEYS[i], values[i]);
        edit.apply();
    }

    private void openPlayer() {
        player = new MediaPlayer();
        player.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_MOVIE)
                .build());
        player.setOnVideoSizeChangedListener((p, w, h) -> {
            videoWidth = w;
            videoHeight = h;
            fitVideo();
        });
        player.setOnPreparedListener(p -> {
            prepared = true;
            status.setVisibility(View.GONE);
            if (resumeMs >= 0) {
                p.seekTo(resumeMs, MediaPlayer.SEEK_CLOSEST);
                resumeMs = -1;
            } else if (startPermille > 0) {
                p.seekTo((long) p.getDuration() * startPermille / 1000, MediaPlayer.SEEK_CLOSEST);
            }
            startPermille = 0;
            if (playWhenReady) startPlayback();
            handler.removeCallbacks(tick);
            handler.post(tick);
            Log.i(TAG, "hazır, süre=" + p.getDuration());
        });
        player.setOnInfoListener((p, what, extra) -> {
            if (what == MediaPlayer.MEDIA_INFO_BUFFERING_START) status.setVisibility(View.VISIBLE);
            if (what == MediaPlayer.MEDIA_INFO_BUFFERING_END) status.setVisibility(View.GONE);
            return false;
        });
        player.setOnCompletionListener(p -> playButton.setText("▶"));
        player.setOnErrorListener((p, what, extra) -> {
            Log.e(TAG, "oynatma hatası " + what + "/" + extra);
            fail();
            return true;
        });
        load();
    }

    private void load() {
        prepared = false;
        status.setVisibility(View.VISIBLE);
        try {
            player.setDataSource(this, uri);
            if (surface != null) player.setSurface(surface);
            player.prepareAsync();
        } catch (Exception e) {
            Log.e(TAG, "açılamadı", e);
            fail();
        }
    }

    private void fail() {
        Toast.makeText(this, urls != null ? "Film açılamadı, bağlantını kontrol et" : "Bu video açılamadı",
                Toast.LENGTH_LONG).show();
        finish();
    }

    private void startPlayback() {
        player.start();
        // Hız yalnızca oynarken ayarlanır; duraklamışken ayarlamak oynatmayı başlatır.
        player.setPlaybackParams(player.getPlaybackParams().setSpeed(speed));
        playButton.setText("❚❚");
    }

    private void chooseSpeed() {
        String[] names = new String[SPEEDS.length];
        for (int i = 0; i < SPEEDS.length; i++) names[i] = speedName(SPEEDS[i]);
        new AlertDialog.Builder(this).setTitle("Oynatma hızı").setItems(names, (d, i) -> {
            speed = SPEEDS[i];
            speedButton.setText(speedName(speed));
            if (prepared && player.isPlaying()) startPlayback();
        }).show();
    }

    private static String speedName(float value) {
        return (value == Math.round(value) ? String.valueOf(Math.round(value)) : String.valueOf(value)) + "x";
    }

    private void chooseQuality() {
        new AlertDialog.Builder(this).setTitle("Kalite")
                .setItems(labels.toArray(new String[0]), (d, i) -> switchQuality(i)).show();
    }

    private void switchQuality(int next) {
        if (next == quality) return;
        if (prepared) {
            resumeMs = player.getCurrentPosition();
            playWhenReady = player.isPlaying();
        }
        quality = next;
        qualityButton.setText(labels.get(quality));
        uri = Uri.parse(urls.get(quality));
        videoWidth = 0;
        player.reset();
        load();
    }

    private View compact(TextView pill) {
        pill.setPadding(Ui.dp(this, 11), Ui.dp(this, 11), Ui.dp(this, 11), Ui.dp(this, 11));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-2, -2);
        lp.setMarginEnd(Ui.dp(this, 6));
        pill.setLayoutParams(lp);
        return pill;
    }

    private void attach(Surface next) {
        surface = next;
        if (player == null) return;
        player.setSurface(surface);
        // Duraklatılmış videoda yeni yüzey boş kalmasın diye kare yeniden çizdirilir.
        if (surface != null && prepared && !player.isPlaying()) {
            player.seekTo(player.getCurrentPosition(), MediaPlayer.SEEK_CLOSEST);
        }
    }

    /** Videoyu en-boy oranını koruyarak ekrana sığdırır. */
    private void fitVideo() {
        if (videoWidth == 0 || videoHeight == 0 || root.getWidth() == 0) return;
        float scale = Math.min((float) root.getWidth() / videoWidth,
                (float) root.getHeight() / videoHeight);
        videoView.setLayoutParams(new FrameLayout.LayoutParams(
                Math.round(videoWidth * scale), Math.round(videoHeight * scale), Gravity.CENTER));
    }

    private void togglePlay() {
        if (!prepared) return;
        if (player.isPlaying()) {
            player.pause();
            playButton.setText("▶");
        } else {
            startPlayback();
        }
    }

    private void toggleControls() {
        boolean show = controls.getVisibility() != View.VISIBLE;
        controls.setVisibility(show ? View.VISIBLE : View.GONE);
        if (!show) panel.setVisibility(View.GONE);
    }

    private void updatePosition() {
        if (!prepared) return;
        int now = player.getCurrentPosition();
        int total = player.getDuration();
        if (total > 0) position.setProgress((int) ((long) now * 1000 / total));
        time.setText(clock(now) + " / " + clock(total));
    }

    private static String clock(int ms) {
        int s = ms / 1000;
        return s >= 3600
                ? String.format(Locale.US, "%d:%02d:%02d", s / 3600, s / 60 % 60, s % 60)
                : String.format(Locale.US, "%d:%02d", s / 60, s % 60);
    }

    @Override
    public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        placePanel();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (prepared) {
            if (player.isPlaying()) {
                player.pause();
                playButton.setText("▶");
            }
            int total = player.getDuration();
            if (total > 0) {
                saveProgress((int) ((long) player.getCurrentPosition() * 1000 / total));
            }
        }
        playWhenReady = false;
    }

    /** Kalınan yer buraya bırakılır; uygulama tarafı alıp kaydeder. */
    private void saveProgress(int permille) {
        try {
            String value = new JSONObject()
                    .put("key", key).put("name", name).put("permille", permille).toString();
            getSharedPreferences("mirtv_player", MODE_PRIVATE).edit()
                    .putString("pending", value).apply();
        } catch (JSONException e) {
            Log.w(TAG, "kayıt yazılamadı", e);
        }
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacks(tick);
        if (player != null) {
            player.release();
            player = null;
        }
        prepared = false;
        super.onDestroy();
    }
}
