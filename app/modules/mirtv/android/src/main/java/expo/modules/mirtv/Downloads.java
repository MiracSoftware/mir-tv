package expo.modules.mirtv;

import android.app.DownloadManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Environment;

/** İndirmeleri Android'in indirme yöneticisi yapar; uygulama kapansa da sürer. */
final class Downloads {
    static final class State {
        boolean done, failed;
        int percent;
    }

    private Downloads() { }

    static void start(Context c, String key, String url, String title, String path, String mime) {
        DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url))
                .setTitle(title)
                .setDescription("Mir TV")
                .setMimeType(mime)
                .setNotificationVisibility(
                        DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                .setDestinationInExternalPublicDir(Environment.DIRECTORY_MOVIES, path);
        long id = manager(c).enqueue(request);
        prefs(c).edit().putLong(key, id).apply();
    }

    /** Uygulamanın kendi güncellemesi: dosya uygulamaya özel klasöre iner. */
    static void startUpdate(Context c, String key, String url, String fileName) {
        remove(c, key);
        DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url))
                .setTitle("Mir TV güncellemesi")
                .setMimeType("application/vnd.android.package-archive")
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE)
                .setDestinationInExternalFilesDir(c, Environment.DIRECTORY_DOWNLOADS, fileName);
        long id = manager(c).enqueue(request);
        prefs(c).edit().putLong(key, id).apply();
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
