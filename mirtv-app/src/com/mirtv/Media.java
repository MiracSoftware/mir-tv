package com.mirtv;

import android.Manifest;
import android.content.ContentUris;
import android.content.Context;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.media.MediaFormat;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.util.Log;
import android.util.LruCache;
import android.util.Size;
import android.widget.ImageView;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Telefondaki videolar ve küçük resimleri. */
final class Media {
    static final class Video {
        Uri uri;
        String name;
        long durationMs;
        int width, height;
        long size;
        boolean hdr;

        boolean is4k() {
            return Math.max(width, height) >= 3840;
        }
    }

    static final ExecutorService WORK = Executors.newFixedThreadPool(3);
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static final LruCache<String, Bitmap> THUMBS =
            new LruCache<>(24 * 1024 * 1024) {
                @Override
                protected int sizeOf(String key, Bitmap value) {
                    return value.getByteCount();
                }
            };

    private Media() { }

    static boolean hasAccess(Context c) {
        return granted(c, Manifest.permission.READ_MEDIA_VIDEO)
                || granted(c, Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED);
    }

    private static boolean granted(Context c, String permission) {
        return c.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
    }

    /** En yeni eklenen en başta. Arka planda çağrılmalı. */
    static List<Video> videos(Context c) {
        List<Video> out = new ArrayList<>();
        String[] columns = {
                MediaStore.Video.Media._ID,
                MediaStore.Video.Media.DISPLAY_NAME,
                MediaStore.Video.Media.DURATION,
                MediaStore.Video.Media.WIDTH,
                MediaStore.Video.Media.HEIGHT,
                MediaStore.Video.Media.SIZE,
                MediaStore.Video.Media.COLOR_TRANSFER};
        try (Cursor cursor = c.getContentResolver().query(
                MediaStore.Video.Media.EXTERNAL_CONTENT_URI, columns, null, null,
                MediaStore.Video.Media.DATE_ADDED + " DESC")) {
            while (cursor != null && cursor.moveToNext()) {
                Video v = new Video();
                v.uri = ContentUris.withAppendedId(
                        MediaStore.Video.Media.EXTERNAL_CONTENT_URI, cursor.getLong(0));
                v.name = cursor.getString(1);
                v.durationMs = cursor.getLong(2);
                v.width = cursor.getInt(3);
                v.height = cursor.getInt(4);
                v.size = cursor.getLong(5);
                int transfer = cursor.getInt(6);
                v.hdr = transfer == MediaFormat.COLOR_TRANSFER_ST2084
                        || transfer == MediaFormat.COLOR_TRANSFER_HLG;
                out.add(v);
            }
        } catch (RuntimeException e) {
            Log.e("MirTV", "videolar okunamadı", e);
        }
        Log.i("MirTV", "video sayısı=" + out.size());
        return out;
    }

    static void thumbnail(ImageView view, Uri uri) {
        String key = uri.toString();
        view.setTag(key);
        Bitmap cached = THUMBS.get(key);
        view.setImageBitmap(cached);
        if (cached != null) return;
        Context app = view.getContext().getApplicationContext();
        WORK.execute(() -> {
            try {
                Bitmap bitmap;
                if ("https".equals(uri.getScheme())) {
                    byte[] data = Films.download(key);
                    bitmap = android.graphics.BitmapFactory.decodeByteArray(data, 0, data.length);
                    if (bitmap == null) return;
                } else {
                    bitmap = app.getContentResolver()
                            .loadThumbnail(uri, new Size(480, 270), null);
                }
                THUMBS.put(key, bitmap);
                // Satır bu arada başka videoya geçtiyse dokunulmaz.
                MAIN.post(() -> {
                    if (key.equals(view.getTag())) view.setImageBitmap(bitmap);
                });
            } catch (Exception e) {
                Log.w("MirTV", "küçük resim alınamadı: " + e.getClass().getSimpleName());
            }
        });
    }
}
