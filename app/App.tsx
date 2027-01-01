import * as DocumentPicker from 'expo-document-picker';
import * as MediaLibrary from 'expo-media-library/legacy';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, BackHandler, Linking, Platform, StyleSheet, View } from 'react-native';

import { downloadState } from './src/downloads';
import { cover, Film, filmByKey, FILMS } from './src/films';
import { Shell } from './src/kit/shell';
import { TabId } from './src/kit/types';
import { Discover } from './src/screens/Discover';
import { FilmSheet } from './src/screens/FilmSheet';
import { Library, Video } from './src/screens/Library';
import { MovieSheet } from './src/screens/MovieSheet';
import { Settings } from './src/screens/Settings';
import { Watch } from './src/screens/Watch';
import { Item, loadSaved, play, Saved, toggleList } from './src/store';
import { colors } from './src/theme';
import { Kind, loadKey, Movie } from './src/tmdb';
import { findUpdate, installUpdate, Update } from './src/update';

/** Uygulama öne geldikçe en sık bu aralıkla güncelleme aranır. */
const CHECK_EVERY = 30 * 60 * 1000;

export default function App() {
  const [tab, setTab] = useState<TabId>('izle');
  const [film, setFilm] = useState<Film | null>(null);
  const [movie, setMovie] = useState<Movie | null>(null);
  const [settings, setSettings] = useState(false);
  const [tmdbKey, setTmdbKey] = useState('');
  const [kind, setKind] = useState<Kind>('popular');
  const [saved, setSaved] = useState<Saved>({ recent: [], list: [] });
  const [access, setAccess] = useState<boolean | null>(null);
  const [videos, setVideos] = useState<Video[] | null>(null);
  const [downloaded, setDownloaded] = useState<Film[]>([]);
  const [update, setUpdate] = useState<Update | null>(null);
  const [updating, setUpdating] = useState<string | null>(null);
  const checked = useRef(0);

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

  const lookForUpdate = useCallback(() => {
    if (Date.now() - checked.current < CHECK_EVERY) return;
    checked.current = Date.now();
    findUpdate()
      .then(setUpdate)
      .catch((error) => console.warn('güncelleme denetlenemedi', error));
  }, []);

  useEffect(() => {
    loadSaved().then(setSaved);
    loadKey().then(setTmdbKey);
    loadVideos();
    lookForUpdate();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      loadVideos();
      lookForUpdate();
    });
    return () => subscription.remove();
  }, [loadVideos, lookForUpdate]);

  useEffect(() => {
    if (tab !== 'kitaplik' || film) return;
    Promise.all(FILMS.map(async (f) => ((await downloadState(f))?.done ? f : null))).then((list) =>
      setDownloaded(list.filter((f): f is Film => f !== null)),
    );
  }, [tab, film]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (tab === 'izle') return false;
      setTab('izle');
      return true;
    });
    return () => subscription.remove();
  }, [tab]);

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
      setFilm(filmByKey(item.key) ?? null);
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

  const picture = (item: Item) => {
    const found = filmByKey(item.key);
    return found ? cover(found) : item.thumb;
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
      else {
        Alert.alert('Yeni sürüm ' + next.version, undefined, [
          { text: 'Sonra', style: 'cancel' },
          { text: 'Güncelle', onPress: () => installUpdate(next, () => {}).catch(() => Alert.alert('Güncelleme yapılamadı')) },
        ]);
      }
    } catch {
      Alert.alert('Denetlenemedi', 'Bağlantını kontrol et.');
    }
  };

  const render = (id: TabId) => {
    if (id === 'izle') {
      return (
        <Watch
          saved={saved}
          update={update?.version}
          updating={updating}
          onUpdate={runUpdate}
          onSettings={() => setSettings(true)}
          onFilm={setFilm}
          onItem={openItem}
          onMenu={menu}
          picture={picture}
          onTurkish={() => {
            setKind('turkish');
            setTab('kesfet');
          }}
        />
      );
    }
    if (id === 'kesfet') {
      return (
        <Discover
          tmdbKey={tmdbKey}
          kind={kind}
          onKind={setKind}
          onSettings={() => setSettings(true)}
          onMovie={setMovie}
        />
      );
    }
    return (
      <Library
        access={access}
        videos={videos}
        downloaded={downloaded}
        list={saved.list}
        picture={picture}
        onAccess={askAccess}
        onPick={pickVideo}
        onVideo={playVideo}
        onFilm={setFilm}
        onItem={openItem}
        onMenu={menu}
      />
    );
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <Shell selected={tab} onSelect={setTab} render={render} />
      {film && <FilmSheet film={film} saved={saved} onSaved={setSaved} onClose={() => setFilm(null)} />}
      {movie && <MovieSheet movie={movie} tmdbKey={tmdbKey} onClose={() => setMovie(null)} />}
      {settings && (
        <Settings
          tmdbKey={tmdbKey}
          onKey={setTmdbKey}
          onCheckUpdate={checkUpdate}
          onClose={() => setSettings(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
});
