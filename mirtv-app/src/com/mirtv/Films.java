package com.mirtv;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Yasal olarak ücretsiz izlenebilen filmler. Liste bilerek elle seçildi: Blender'ın
 * açık lisanslı filmleri ve telif süresi dolmuş sessiz klasikler. Dosyalar
 * Internet Archive'dan (archive.org) oynatılır.
 */
final class Films {
    static final class Film {
        final String id, title, category, about, license;
        final int year, minutes;
        /** Aynı filmin archive.org kayıtları; ilki kapak için kullanılır. */
        final String[] sources;

        Film(String id, String title, String category, int year, int minutes, String license,
                String about, String[] sources) {
            this.category = category;
            this.id = id;
            this.title = title;
            this.year = year;
            this.minutes = minutes;
            this.license = license;
            this.about = about;
            this.sources = sources;
        }

        /** "Devam et" ve "Listem" kayıtlarında kullanılan anahtar. */
        String key() {
            return "film:" + id;
        }

        String cover() {
            return "https://archive.org/services/img/" + sources[0];
        }

        String details() {
            return year + " · " + minutes + " dk · " + license;
        }
    }

    static final class Quality {
        final String label, url;
        final int width;
        final long size;

        Quality(String label, String url, int width, long size) {
            this.label = label;
            this.url = url;
            this.width = width;
            this.size = size;
        }
    }

    static final String ANIMATION = "Animasyon", SILENT = "Klasik", DOCUMENTARY = "Belgesel";

    // Klasiklerde yalnızca başlıca yaratıcıları 1956'da ya da daha önce ölmüş filmler var.
    static final Film[] ALL = {
            film("sintel", "Sintel", ANIMATION, 2010, 15, "CC BY",
                    "Genç bir kadın, kaybettiği yavru ejderhayı bulmak için uzun bir yolculuğa çıkar.",
                    "Sintel"),
            film("steel", "Tears of Steel", ANIMATION, 2012, 12, "CC BY",
                    "Amsterdam'da bir grup bilim insanı, robotlardan kurtulmak için geçmişi canlandırır.",
                    "tearsofsteelblendervfxopenmovie800p", "Tears-of-Steel"),
            film("charge", "Charge", ANIMATION, 2022, 4, "CC BY",
                    "Enerjinin kıymetli olduğu bir gelecekte yaşlı bir adam pil peşine düşer.",
                    "charge-blender-open-movie-1608p", "charge_202601"),
            film("sprite", "Sprite Fright", ANIMATION, 2021, 10, "CC BY",
                    "Ormana giden bir grup genç, sevimli görünen ama tehlikeli yaratıklarla karşılaşır.",
                    "sprite-fright", "sprite-fright-2021"),
            film("spring", "Spring", ANIMATION, 2019, 8, "CC BY",
                    "Bir çoban kız ve köpeği, baharı getirmek için eski ruhlarla yüzleşir.",
                    "springopenmovie"),
            film("coffee", "Coffee Run", ANIMATION, 2020, 3, "CC BY",
                    "Kahvenin gazıyla koşan bir kadın, anılarının içinden geçer.",
                    "coffee-run"),
            film("wing", "Wing It!", ANIMATION, 2023, 4, "CC BY",
                    "Bir kedi ile bir köpek, derme çatma bir uzay aracını uçurmaya çalışır.",
                    "wing_it", "wing-it"),
            film("agent", "Agent 327", ANIMATION, 2017, 4, "CC BY-ND",
                    "Hollandalı gizli ajan, bir berber dükkânında pusuya düşer.",
                    "agent327operationbarbershop"),
            film("glass", "Glass Half", ANIMATION, 2015, 3, "CC BY",
                    "İki kişi bir sergide sanatın ne olduğu üzerine kavgaya tutuşur.",
                    "GlassHalf1080p"),
            film("llama1", "Caminandes: Lama Draması", ANIMATION, 2013, 2, "CC BY",
                    "İnatçı bir lama yolun karşısına geçmeye çalışır.",
                    "Caminandes1LlamaDrama"),
            film("llama2", "Caminandes: Büyük İkilem", ANIMATION, 2013, 2, "CC BY",
                    "Lama Koro ile çitin arkasındaki lezzetli otlar.",
                    "Caminandes2GranDillama"),
            film("llama3", "Caminandes: Llamigos", ANIMATION, 2016, 3, "CC BY",
                    "Koro, bir penguenle yemiş kavgasına tutuşur.",
                    "CaminandesLlamigos"),
            film("bunny", "Big Buck Bunny", ANIMATION, 2008, 10, "CC BY",
                    "İri ve sakin bir tavşan, kendisine sataşan üç kemirgenden hesap sorar.",
                    "BigBuckBunnyFULLHD60FPS", "BigBuckBunny_124", "BigBuckBunny_328"),
            film("cosmos", "Cosmos Laundromat", ANIMATION, 2015, 12, "CC BY",
                    "Issız bir adadaki mutsuz bir koyun, tuhaf bir satıcıyla tanışır.",
                    "CosmosLaundromatFirstCycle"),
            film("elephants", "Elephants Dream", ANIMATION, 2006, 11, "CC BY",
                    "İki adam, dev ve garip bir makinenin içinde dolaşır.",
                    "ElephantsDream"),
            film("sita", "Sita Sings the Blues", ANIMATION, 2008, 82, "CC0",
                    "Ramayana destanı, caz şarkıları eşliğinde Sita'nın gözünden anlatılır.",
                    "Sita_Sings_the_Blues"),

            film("rip", "RiP: A Remix Manifesto", DOCUMENTARY, 2008, 86, "CC BY-NC",
                    "Remiks kültürü ve telif hakları üzerine bir belgesel.",
                    "rip_a_remix_manifesto"),
            film("steal", "Steal This Film", DOCUMENTARY, 2006, 32, "Serbest dağıtım",
                    "Dosya paylaşımı tartışmasını paylaşanların tarafından anlatan belgesel.",
                    "StealThisFilmPart1"),
            film("camera", "Kameralı Adam", DOCUMENTARY, 1929, 65, "Kamu malı",
                    "Dziga Vertov, bir şehrin gününü sinemanın bütün hünerleriyle kaydeder.",
                    "ElHombreConLaCamara", "ChelovekskinoapparatomManWithAMovieCamera"),
            film("nanook", "Kuzeyli Nanook", DOCUMENTARY, 1922, 78, "Kamu malı",
                    "Kuzey Kutbu'nda bir İnuit ailesinin yaşam mücadelesi.",
                    "NanookOfTheNorth-HD"),

            film("moon", "Ay'a Seyahat", SILENT, 1902, 11, "Kamu malı",
                    "Georges Méliès'nin gökbilimcileri Ay'a gönderdiği sinema klasiği.",
                    "ATripToTheMoon20Fps"),
            film("voyage", "İmkânsız Yolculuk", SILENT, 1904, 20, "Kamu malı",
                    "Méliès'nin kâşifleri bu kez Güneş'e doğru yola çıkar.",
                    "the-impossible-voyage-1904-directed-by-georges-melies", "The_Impossible_Voyage"),
            film("train", "Büyük Tren Soygunu", SILENT, 1903, 12, "Kamu malı",
                    "Western sinemasının öncülerinden: haydutlar bir treni soyar.",
                    "0053_Great_Train_Robbery_The"),
            film("gertie", "Dinozor Gertie", SILENT, 1914, 14, "Kamu malı",
                    "Winsor McCay'in çizdiği, sahibini dinleyen sevimli dinozor.",
                    "GertieTheDinosaur"),
            film("caligari", "Dr. Caligari'nin Muayenehanesi", SILENT, 1920, 72, "Kamu malı",
                    "Bir panayır göstericisi ve uyurgezeri üzerine Alman dışavurumcu klasiği.",
                    "thecabinetofdrcaligari"),
            film("badluck", "Yedi Yıl Uğursuzluk", SILENT, 1921, 62, "Kamu malı",
                    "Max Linder kırılan bir aynanın ardından talihsizlikten talihsizliğe koşar.",
                    "seven-years-bad-luck-1921-tmdb97995", "silent-seven-years-bad-luck"),
            film("nosferatu", "Nosferatu", SILENT, 1922, 84, "Kamu malı",
                    "F. W. Murnau'nun vampir hikâyesi; sessiz korku sinemasının temel taşlarından.",
                    "Nosferatu1922VHS"),
            film("blossoms", "Kırık Çiçekler", SILENT, 1919, 89, "Kamu malı",
                    "D. W. Griffith'ten Londra'nın yoksul mahallesinde hüzünlü bir hikâye.",
                    "Broken.Blossoms"),
            film("laugh", "Son Adam", SILENT, 1924, 88, "Kamu malı",
                    "Görevinden alınan yaşlı bir otel kapıcısının dünyası yıkılır.",
                    "the-last-laugh-restored-720p-hd"),
            film("faust", "Faust", SILENT, 1926, 106, "Kamu malı",
                    "Murnau'nun şeytanla anlaşan bilge efsanesi uyarlaması.",
                    "Faust1926_201706", "Faust1926_201808"),
            film("earth", "Toprak", SILENT, 1930, 78, "Kamu malı",
                    "Dovzhenko'nun bir Ukrayna köyünü anlatan şiirsel filmi.",
                    "earth_1930", "1930-earth"),
    };

    private static Film film(String id, String title, String category, int year, int minutes,
            String license, String about, String... sources) {
        return new Film(id, title, category, year, minutes, license, about, sources);
    }

    private Films() { }

    static Film byKey(String key) {
        for (Film film : ALL) {
            if (film.key().equals(key)) return film;
        }
        return null;
    }

    static byte[] download(String address) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
        connection.setConnectTimeout(15000);
        connection.setReadTimeout(20000);
        try (InputStream in = connection.getInputStream()) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[16384];
            int read;
            while ((read = in.read(buffer)) > 0) out.write(buffer, 0, read);
            return out.toByteArray();
        } finally {
            connection.disconnect();
        }
    }

    /** Filmin oynatılabilir sürümleri, en yüksek çözünürlük başta. Arka planda çağrılmalı. */
    static List<Quality> qualities(Film film) {
        List<Quality> found = new ArrayList<>();
        for (String source : film.sources) {
            try {
                JSONObject meta = new JSONObject(new String(
                        download("https://archive.org/metadata/" + source),
                        StandardCharsets.UTF_8));
                JSONArray files = meta.getJSONArray("files");
                for (int i = 0; i < files.length(); i++) {
                    JSONObject file = files.getJSONObject(i);
                    String name = file.getString("name");
                    int width = file.optInt("width");
                    int height = file.optInt("height");
                    if (!name.endsWith(".mp4") || width == 0) continue;
                    String label = width >= 3800 ? "4K" : width >= 2000 ? "2K" : width >= 1900 ? "1080p"
                            : width >= 1200 ? "720p" : height + "p";
                    // Aynı çözünürlükten tek seçenek yeter.
                    if (found.stream().anyMatch(q -> q.label.equals(label))) continue;
                    String url = "https://archive.org/download/" + source + "/"
                            + android.net.Uri.encode(name, "/");
                    found.add(new Quality(label, url, width, file.optLong("size")));
                }
            } catch (Exception e) {
                android.util.Log.w("MirTV", "kalite listesi alınamadı: " + source, e);
            }
        }
        found.sort(Comparator.comparingInt((Quality q) -> q.width).reversed());
        return found;
    }
}
