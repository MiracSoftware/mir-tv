// Film sayfası: bilgiler, kalite seçimi, oynat, indir ve listeye ekle.
import { Image } from 'expo-image';
import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DownloadState, downloadState, removeDownload, startDownload } from './downloads';
import { cover, details, Film, filmKey, qualities, Quality } from './films';
import { play, Saved, toggleList } from './store';
import { colors, Pill } from './ui';

const sizeText = (bytes: number) =>
  bytes >= 1e9 ? (bytes / 1e9).toFixed(1) + ' GB' : Math.floor(bytes / 1e6) + ' MB';

export function FilmScreen(props: {
  film: Film;
  saved: Saved;
  onSaved: (saved: Saved) => void;
  onBack: () => void;
}) {
  const { film, saved, onSaved } = props;
  const [found, setFound] = useState<Quality[] | null>(null);
  const [selected, setSelected] = useState(0);
  const [download, setDownload] = useState<DownloadState>(null);

  const load = useCallback(() => {
    setFound(null);
    qualities(film).then((list) => {
      // Liste büyükten küçüğe sıralı: varsayılan en yüksek sürüm.
      setSelected(0);
      setFound(list);
    });
  }, [film]);

  const refresh = useCallback(() => {
    downloadState(film).then(setDownload);
  }, [film]);

  useEffect(() => {
    load();
    refresh();
    const timer = setInterval(refresh, 1000);
    return () => clearInterval(timer);
  }, [load, refresh]);

  const ready = download?.done && download.uri;

  const start = async () => {
    const options = { key: filmKey(film), title: film.title };
    if (ready) {
      onSaved(await play({ ...options, uri: download.uri! }));
    } else if (found?.length) {
      onSaved(
        await play({
          ...options,
          uri: found[selected].url,
          urls: found.map((q) => q.url),
          labels: found.map((q) => q.label),
          quality: selected,
        }),
      );
    } else if (found) {
      load();
    }
  };

  const onDownload = async () => {
    if (download?.done) {
      Alert.alert('İndirilen film', 'Telefondan silinsin mi?', [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Sil', style: 'destructive', onPress: () => removeDownload(film).then(refresh) },
      ]);
      return;
    }
    if (download) {
      await removeDownload(film);
      if (!download.failed) return refresh();
    }
    if (!found?.length) {
      Alert.alert('Kalite seçenekleri henüz yüklenmedi');
      return;
    }
    await startDownload(film, found[selected]);
    refresh();
  };

  const playLabel = ready
    ? '▶ Oynat (indirilen)'
    : found === null
      ? 'Kalite seçenekleri yükleniyor…'
      : found.length
        ? '▶ Oynat'
        : 'Bağlanılamadı. Tekrar dene';
  const downloadLabel = !download
    ? '⬇ İndir'
    : download.done
      ? '✓ İndirildi · Sil'
      : download.failed
        ? 'İndirilemedi · Tekrar dene'
        : `İndiriliyor %${download.percent} · İptal`;
  const listed = saved.list.some((item) => item.key === filmKey(film));

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Pill label="‹ Geri" onPress={props.onBack} style={styles.back} />
      <Image source={cover(film)} style={styles.cover} contentFit="contain" />
      <Text style={styles.title}>{film.title}</Text>
      <Text style={styles.details}>{details(film)}</Text>
      <Text style={styles.about}>{film.about}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {found?.map((q, i) => (
          <Pill
            key={q.label}
            label={q.label + ' · ' + sizeText(q.size)}
            selected={i === selected}
            onPress={() => setSelected(i)}
            style={styles.chip}
          />
        ))}
      </ScrollView>
      <View style={styles.buttons}>
        <Pill label={playLabel} selected onPress={start} />
        <Pill label={downloadLabel} onPress={onDownload} />
        <Pill
          label={listed ? '★ Listemde' : '☆ Listeme ekle'}
          onPress={() => onSaved(toggleList({ key: filmKey(film), name: film.title, permille: 0 }))}
        />
      </View>
      <Text style={styles.source}>
        Kaynak: Internet Archive (archive.org)
        {film.category === 'Animasyon' && film.license.startsWith('CC BY')
          ? '\nYapımcıya atıf: ' + film.license + ' lisansı (Blender filmleri © Blender Foundation)'
          : ''}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 18, paddingBottom: 32 },
  back: { alignSelf: 'flex-start', marginBottom: 10 },
  cover: { width: '100%', height: 220 },
  title: { color: colors.ink, fontSize: 30, fontWeight: 'bold', textAlign: 'center', marginTop: 14 },
  details: { color: colors.mute, fontSize: 13, textAlign: 'center', marginTop: 4 },
  about: { color: colors.ink, fontSize: 15, lineHeight: 21, marginVertical: 14 },
  chip: { marginRight: 8 },
  buttons: { gap: 12, marginTop: 12 },
  source: { color: colors.mute, fontSize: 12, marginTop: 14, lineHeight: 18 },
});
