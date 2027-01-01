package com.mirtv;

import android.app.DownloadManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Environment;

/** İndirilen filmler. İşi Android'in indirme yöneticisi yapar; dosyalar Movies/MirTV'ye iner. */
final class Downloads {
    static final class State {
        boolean done, failed;
        int percent;
    }

    private Downloads() { }

    static void start(Context c, Films.Film film, Films.Quality quality) {
        DownloadManager.Request request = new DownloadManager.Request(Uri.parse(quality.url))
                .setTitle(film.title)
                .setDescription("Mir TV · " + quality.label)
                .setMimeType("video/mp4")
                .setNotificationVisibility(
                        DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                .setDestinationInExternalPublicDir(Environment.DIRECTORY_MOVIES,
                        "MirTV/" + film.id + "-" + quality.label + ".mp4");
        long id = manager(c).enqueue(request);
        prefs(c).edit().putLong(film.key(), id).apply();
    }

    /** İndirme yoksa (ya da dosya silinmişse) null. */
    static State state(Context c, String key) {
        long id = prefs(c).getLong(key, -1);
        if (id < 0) return null;
        try (Cursor cursor = manager(c).query(new DownloadManager.Query().setFilterById(id))) {
            if (cursor == null || !cursor.moveToFirst()) {
                prefs(c).edit().remove(key).apply();
                return null;
            }
            State state = new State();
            int status = cursor.getInt(
                    cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
            long got = cursor.getLong(cursor.getColumnIndexOrThrow(
                    DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
            long total = cursor.getLong(
                    cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
            state.done = status == DownloadManager.STATUS_SUCCESSFUL;
            state.failed = status == DownloadManager.STATUS_FAILED;
            state.percent = total > 0 ? (int) (got * 100 / total) : 0;
            return state;
        }
    }

    static boolean isDone(Context c, String key) {
        State state = state(c, key);
        return state != null && state.done && file(c, key) != null;
    }

    /** İnen dosyanın adresi; yoksa null. */
    static Uri file(Context c, String key) {
        long id = prefs(c).getLong(key, -1);
        return id < 0 ? null : manager(c).getUriForDownloadedFile(id);
    }

    /** İndirmeyi durdurur ve dosyasını siler. */
    static void remove(Context c, String key) {
        long id = prefs(c).getLong(key, -1);
        if (id >= 0) manager(c).remove(id);
        prefs(c).edit().remove(key).apply();
    }

    private static DownloadManager manager(Context c) {
        return c.getSystemService(DownloadManager.class);
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("downloads", Context.MODE_PRIVATE);
    }
}
