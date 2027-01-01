import * as DocumentPicker from 'expo-document-picker';
import * as MediaLibrary from 'expo-media-library/legacy';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  AppState,
  BackHandler,
  FlatList,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import Mirtv, { Insets } from './modules/mirtv';
import { downloadState } from './src/downloads';
import { cover, details, Film, filmByKey, filmKey, FILMS } from './src/films';
import { FilmScreen } from './src/FilmScreen';
import { Item, loadSaved, play, Saved, toggleList } from './src/store';
import { findUpdate, installUpdate, Update, VERSION } from './src/update';
import { Card, colors, Pill, Row, text } from './src/ui';

const TABS = [
  ['⌂', 'Ana ekran'],
  ['✦', 'Filmler'],
  ['▶', 'Kitaplık'],
  ['★', 'Listem'],
];
const FILTERS = ['Tümü', '4K'];

type Video = MediaLibrary.Asset;

const is4k = (v: Video) => Math.max(v.width, v.height) >= 3840;

function describe(v: Video) {
  const seconds = Math.floor(v.duration);
  const length = seconds >= 60 ? Math.floor(seconds / 60) + ' dk' : seconds + ' sn';
  return length + ' · ' + (is4k(v) ? '4K' : Math.min(v.width, v.height) + 'p');
}

/** Kenar boşlukları; ekran döndükçe yeniden ölçülür. */
function useInsets() {
  const { width, height } = useWindowDimensions();
  const [insets, setInsets] = useState<Insets>({ top: 0, bottom: 0, left: 0, right: 0 });
  useEffect(() => {
    const read = () => Mirtv.insets().then(setInsets);
    read();
    // İlk açılışta pencere ölçüleri biraz geç gelebilir.
    const later = setTimeout(read, 500);
    return () => clearTimeout(later);
  }, [width, height]);
  return insets;
}

export default function App() {
  const insets = useInsets();
  const padding = {
    paddingTop: insets.top,
    paddingBottom: insets.bottom,
    paddingLeft: insets.left,
    paddingRight: insets.right,
  };
  return (
    <View style={[styles.screen, padding]}>
      <StatusBar style="light" />
      <Main />
    </View>
  );
}

function Main() {
  const [tab, setTab] = useState(0);
  const [filter, setFilter] = useState(0);
  const [open, setOpen] = useState<Film | null>(null);
  const [saved, setSaved] = useState<Saved>({ recent: [], list: [] });
  const [access, setAccess] = useState<boolean | null>(null);
  const [videos, setVideos] = useState<Video[] | null>(null);
  const [downloaded, setDownloaded] = useState<Film[]>([]);
  const [update, setUpdate] = useState<Update | null>(null);
  const [updating, setUpdating] = useState<string | null>(null);

  const loadVideos = useCallback(async () => {
    const permission = await MediaLibrary.getPermissionsAsync(false, ['video']);
    setAccess(permission.granted);
    if (!permission.granted) return;
    const page = await MediaLibrary.getAssetsAsync({
      mediaType: 'video',
      first: 2000,
      sortBy: [['creationTime', false]],
    });
    setVideos(page.assets);
  }, []);

  useEffect(() => {
    loadSaved().then(setSaved);
    loadVideos();
    findUpdate()
      .then(setUpdate)
      .catch((error) => console.warn('güncelleme denetlenemedi', error));
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') loadVideos();
    });
    return () => subscription.remove();
  }, [loadVideos]);

  useEffect(() => {
    if (tab !== 1 || open) return;
    Promise.all(FILMS.map(async (film) => ((await downloadState(film))?.done ? film : null))).then(
      (list) => setDownloaded(list.filter((film): film is Film => film !== null)),
    );
  }, [tab, open]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (open) setOpen(null);
      else if (tab !== 0) setTab(0);
      else return false;
      return true;
    });
    return () => subscription.remove();
  }, [open, tab]);

  const askAccess = async () => {
    const permission = await MediaLibrary.requestPermissionsAsync(false, ['video']);
    // Sistem artık sormuyorsa izin uygulama ayarlarından verilebilir.
    if (!permission.granted && !permission.canAskAgain) await Linking.openSettings();
    await loadVideos();
  };

  const playVideo = async (video: Video) => {
    // iOS'ta dosyanın gerçek adresi ayrıca istenir (gerekirse iCloud'dan iner).
    const uri =
      Platform.OS === 'ios'
        ? (await MediaLibrary.getAssetInfoAsync(video)).localUri
        : video.uri;
    if (!uri) {
      Alert.alert('Bu video açılamadı');
      return;
    }
    setSaved(await play({ uri, key: 'lib:' + video.id, title: video.filename }, video.uri));
  };

  const pickVideo = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: 'video/*',
      copyToCacheDirectory: Platform.OS === 'ios',
    });
    if (!result.canceled) {
      const file = result.assets[0];
      setSaved(await play({ uri: file.uri, title: file.name }));
    }
  };

  const openItem = async (item: Item) => {
    if (item.key.startsWith('film:')) {
      setOpen(filmByKey(item.key) ?? null);
      return;
    }
    const id = item.key.slice('lib:'.length);
    const video = videos?.find((v) => v.id === id);
    if (video) await playVideo(video);
    else Alert.alert('Video bulunamadı', 'Silinmiş ya da erişim izni kaldırılmış olabilir.');
  };

  const menu = (item: Item) => {
    const listed = saved.list.some((other) => other.key === item.key);
    Alert.alert(item.name, undefined, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: listed ? 'Listemden çıkar' : 'Listeme ekle', onPress: () => setSaved(toggleList(item)) },
    ]);
  };

  const filmItem = (film: Film): Item => ({ key: filmKey(film), name: film.title, permille: 0 });
  const videoItem = (v: Video): Item => ({
    key: 'lib:' + v.id,
    name: v.filename,
    thumb: v.uri,
    permille: 0,
  });
  const picture = (item: Item) => {
    const film = filmByKey(item.key);
    return film ? cover(film) : item.thumb;
  };

  const runUpdate = async () => {
    if (!update || updating) return;
    setUpdating('İndiriliyor…');
    try {
      await installUpdate(update, (percent) => setUpdating(`İndiriliyor %${percent}`));
    } catch {
      Alert.alert('Güncelleme yapılamadı', 'Bağlantını kontrol edip tekrar dene.');
    }
    setUpdating(null);
  };

  const checkUpdate = async () => {
    try {
      const next = await findUpdate();
      setUpdate(next);
      if (!next) Alert.alert('Güncel', 'En yeni sürümü kullanıyorsun.');
    } catch {
      Alert.alert('Denetlenemedi', 'Bağlantını kontrol et.');
    }
  };

  const accessCard = (
    <View style={styles.card}>
      <Text style={styles.cardText}>
        Telefonundaki videoları burada göstermek için izin gerekiyor.
      </Text>
      <Pill label="İzin ver" selected onPress={askAccess} />
    </View>
  );
  const picker = <Pill label="Dosyalardan video seç" onPress={pickVideo} style={styles.picker} />;
  const filmRow = (film: Film) => (
    <Row
      key={film.id}
      name={film.title}
      info={details(film)}
      image={cover(film)}
      onPress={() => setOpen(film)}
      onLongPress={() => menu(filmItem(film))}
    />
  );

  const home = () => (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={text.title}>
        Mir<Text style={{ color: colors.accent }}>TV</Text>
      </Text>
      {update && (
        <View style={styles.card}>
          <Text style={styles.cardText}>Yeni sürüm hazır: {update.version}</Text>
          <Pill
            label={updating ?? (Platform.OS === 'android' ? 'Güncelle' : 'Sürüm sayfasını aç')}
            selected
            onPress={runUpdate}
          />
        </View>
      )}
      {saved.recent.length > 0 && (
        <>
          <Text style={text.heading}>İzlemeye devam et</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {saved.recent.map((item) => (
              <Card
                key={item.key}
                name={item.name}
                image={picture(item)}
                width={220}
                height={124}
                permille={item.permille}
                onPress={() => openItem(item)}
                onLongPress={() => menu(item)}
              />
            ))}
          </ScrollView>
        </>
      )}
      <Text style={text.heading} onPress={() => setTab(1)}>
        Ücretsiz filmler  ›
      </Text>
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={FILMS}
        keyExtractor={(film) => film.id}
        renderItem={({ item: film }) => (
          <Card
            name={film.title}
            image={cover(film)}
            width={130}
            height={150}
            onPress={() => setOpen(film)}
            onLongPress={() => menu(filmItem(film))}
          />
        )}
      />
      {access === false && accessCard}
      {videos && videos.length > 0 && (
        <>
          <Text style={text.heading} onPress={() => setTab(2)}>
            Telefonumdakiler  ›
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {videos.slice(0, 15).map((v) => (
              <Card
                key={v.id}
                name={v.filename}
                image={v.uri}
                width={130}
                height={150}
                onPress={() => playVideo(v)}
                onLongPress={() => menu(videoItem(v))}
              />
            ))}
          </ScrollView>
        </>
      )}
      {videos?.length === 0 && <Text style={text.note}>Telefonda video bulunamadı.</Text>}
      {picker}
      <Text style={styles.version} onPress={checkUpdate}>
        Sürüm {VERSION} · Güncellemeleri denetle
      </Text>
    </ScrollView>
  );

  const films = () => (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={text.title}>Filmler</Text>
      <Text style={text.note}>
        Yasal olarak ücretsiz {FILMS.length} film. İnternetten izle ya da indirip internetsiz izle.
      </Text>
      {downloaded.length > 0 && (
        <>
          <Text style={text.heading}>İndirilenler</Text>
          {downloaded.map(filmRow)}
        </>
      )}
      {(['Animasyon', 'Belgesel', 'Klasik'] as const).map((category) => (
        <View key={category}>
          <Text style={text.heading}>{category}</Text>
          {FILMS.filter((film) => film.category === category).map(filmRow)}
        </View>
      ))}
    </ScrollView>
  );

  const library = () => (
    <FlatList
      contentContainerStyle={styles.page}
      data={access ? (videos ?? []).filter((v) => filter === 0 || is4k(v)) : []}
      keyExtractor={(v) => v.id}
      ListHeaderComponent={
        <>
          <Text style={text.title}>Kitaplık</Text>
          <View style={styles.chips}>
            {FILTERS.map((name, i) => (
              <Pill key={name} label={name} selected={i === filter} onPress={() => setFilter(i)} />
            ))}
          </View>
          {access === false && accessCard}
        </>
      }
      ListEmptyComponent={
        access ? (
          <Text style={text.note}>{videos ? 'Bu bölümde video yok.' : 'Yükleniyor…'}</Text>
        ) : undefined
      }
      ListFooterComponent={picker}
      renderItem={({ item: v }) => (
        <Row
          name={v.filename}
          info={describe(v)}
          image={v.uri}
          onPress={() => playVideo(v)}
          onLongPress={() => menu(videoItem(v))}
        />
      )}
    />
  );

  const myList = () => (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={text.title}>Listem</Text>
      {saved.list.length === 0 && (
        <Text style={text.note}>Bir videoya basılı tutup "Listeme ekle"yi seç.</Text>
      )}
      {saved.list.map((item) => (
        <Row
          key={item.key}
          name={item.name}
          image={picture(item)}
          onPress={() => openItem(item)}
          onLongPress={() => menu(item)}
        />
      ))}
    </ScrollView>
  );

  if (open) {
    return (
      <FilmScreen film={open} saved={saved} onSaved={setSaved} onBack={() => setOpen(null)} />
    );
  }

  return (
    <>
      <View style={styles.content}>{[home, films, library, myList][tab]()}</View>
      <View style={styles.nav}>
        {TABS.map(([icon, name], i) => (
          <Pressable key={name} style={styles.navItem} onPress={() => setTab(i)}>
            <View style={[styles.navIcon, i === tab && { backgroundColor: colors.accent }]}>
              <Text style={{ color: i === tab ? colors.onAccent : colors.mute, fontSize: 16 }}>
                {icon}
              </Text>
            </View>
            <Text style={{ color: i === tab ? colors.ink : colors.mute, fontSize: 12 }}>{name}</Text>
          </Pressable>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { flex: 1 },
  page: { padding: 18, paddingBottom: 24 },
  card: { backgroundColor: colors.card2, borderRadius: 14, padding: 16, marginTop: 20, gap: 12 },
  cardText: { color: colors.ink, fontSize: 14 },
  chips: { flexDirection: 'row', gap: 8, marginTop: 12, marginBottom: 8 },
  picker: { marginTop: 16 },
  version: { color: colors.mute, fontSize: 12, textAlign: 'center', marginTop: 20 },
  nav: { flexDirection: 'row', backgroundColor: colors.card, paddingVertical: 8 },
  navItem: { flex: 1, alignItems: 'center' },
  navIcon: { width: 60, height: 30, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
