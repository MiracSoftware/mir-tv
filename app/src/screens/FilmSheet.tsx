// Ücretsiz filmin sayfası: kalite seçimi, oynat, indir ve listeye ekle.
import { Image } from 'expo-image';
import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { DownloadState, downloadState, removeDownload, startDownload } from '../downloads';
import { cover, details, Film, filmKey, qualities, Quality } from '../films';
import { Sheet } from '../kit/common';
import { ActionButton, Segmented } from '../kit/controls';
import { play, Saved, toggleList } from '../store';
import { colors, type } from '../theme';

const sizeText = (bytes: number) =>
  bytes >= 1e9 ? (bytes / 1e9).toFixed(1) + ' GB' : Math.floor(bytes / 1e6) + ' MB';

export function FilmSheet(props: {
  film: Film;
  saved: Saved;
  onSaved: (saved: Saved) => void;
  onClose: () => void;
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
    ? 'Oynat'
    : found === null
      ? 'Yükleniyor…'
      : found.length
        ? 'Oynat'
        : 'Bağlanılamadı · Tekrar dene';
  const downloadLabel = !download
    ? 'İndir'
    : download.done
      ? 'İndirildi · Sil'
      : download.failed
        ? 'İndirilemedi · Tekrar dene'
        : `İndiriliyor %${download.percent} · İptal`;
  const listed = saved.list.some((item) => item.key === filmKey(film));

  return (
    <Sheet onClose={props.onClose}>
      <View style={styles.body}>
        <Image source={cover(film)} style={styles.cover} contentFit="contain" />
        <View style={styles.titles}>
          <Text style={[type.title, styles.center]}>{film.title}</Text>
          <Text style={type.note}>{details(film)}</Text>
        </View>
        <ActionButton primary wide label={playLabel} onPress={start} />
        {!!found?.length && (
          <View style={styles.quality}>
            <Segmented
              options={found.map((q) => ({ id: q.label, label: q.label }))}
              value={found[selected].label}
              onChange={(label) => setSelected(found.findIndex((q) => q.label === label))}
            />
            <Text style={[type.note, styles.center]}>{sizeText(found[selected].size)}</Text>
          </View>
        )}
        <ActionButton wide label={downloadLabel} onPress={onDownload} />
        <ActionButton
          wide
          label={listed ? 'Listemden çıkar' : 'Listeme ekle'}
          onPress={() => onSaved(toggleList({ key: filmKey(film), name: film.title, permille: 0 }))}
        />
        <Text style={type.body}>{film.about}</Text>
        <Text style={styles.source}>
          Kaynak: Internet Archive (archive.org)
          {film.category === 'Animasyon' && film.license.startsWith('CC BY')
            ? '\nYapımcıya atıf: ' + film.license + ' lisansı (Blender filmleri © Blender Foundation)'
            : ''}
        </Text>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 14 },
  cover: { width: '100%', aspectRatio: 16 / 10, borderRadius: 14, backgroundColor: colors.surface },
  titles: { alignItems: 'center', gap: 2 },
  center: { textAlign: 'center' },
  quality: { gap: 6 },
  source: { ...type.note, fontSize: 12 },
});
