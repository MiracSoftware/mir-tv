package com.mirtv;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** "İzlemeye devam et" ve "Listem" kayıtları; yalnızca telefonda tutulur. */
final class Store {
    static final class Item {
        final String uri;
        final String name;
        /** Binde olarak izlenen kısım. */
        final int progress;

        Item(String uri, String name, int progress) {
            this.uri = uri;
            this.name = name;
            this.progress = progress;
        }
    }

    private static final String RECENT = "recent";
    private static final String LIST = "list";
    private static final int RECENT_LIMIT = 12;

    private Store() { }

    static List<Item> recent(Context c) {
        return read(c, RECENT);
    }

    static List<Item> list(Context c) {
        return read(c, LIST);
    }

    static int progress(Context c, String uri) {
        for (Item item : recent(c)) {
            if (item.uri.equals(uri)) return item.progress;
        }
        return 0;
    }

    /** En son izlenen başa gelir; neredeyse biten video listeden düşer. */
    static void saveProgress(Context c, String uri, String name, int progress) {
        List<Item> items = recent(c);
        items.removeIf(item -> item.uri.equals(uri));
        if (progress < 980) items.add(0, new Item(uri, name, progress));
        while (items.size() > RECENT_LIMIT) items.remove(items.size() - 1);
        write(c, RECENT, items);
    }

    static boolean inList(Context c, String uri) {
        return list(c).stream().anyMatch(item -> item.uri.equals(uri));
    }

    static void toggleList(Context c, String uri, String name) {
        List<Item> items = list(c);
        if (!items.removeIf(item -> item.uri.equals(uri))) items.add(0, new Item(uri, name, 0));
        write(c, LIST, items);
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("store", Context.MODE_PRIVATE);
    }

    private static List<Item> read(Context c, String key) {
        List<Item> items = new ArrayList<>();
        try {
            JSONArray array = new JSONArray(prefs(c).getString(key, "[]"));
            for (int i = 0; i < array.length(); i++) {
                JSONObject o = array.getJSONObject(i);
                items.add(new Item(o.getString("uri"), o.getString("name"), o.optInt("progress")));
            }
        } catch (JSONException e) {
            android.util.Log.w("MirTV", "kayıt okunamadı: " + key, e);
        }
        return items;
    }

    private static void write(Context c, String key, List<Item> items) {
        JSONArray array = new JSONArray();
        try {
            for (Item item : items) {
                array.put(new JSONObject()
                        .put("uri", item.uri)
                        .put("name", item.name)
                        .put("progress", item.progress));
            }
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
        prefs(c).edit().putString(key, array.toString()).apply();
    }
}
