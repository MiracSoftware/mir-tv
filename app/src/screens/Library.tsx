// Kitaplık: telefondaki videolar, indirilen filmler ve Listem.
import * as MediaLibrary from 'expo-media-library/legacy';
import { useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { cover, details, Film, filmKey } from '../films';
import { Empty, Row } from '../kit/common';
import { ActionButton, Segmented } from '../kit/controls';
import { TAB_SPACE } from '../kit/shell';
import { Item } from '../store';
import { space, type } from '../theme';

export type Video = MediaLibrary.Asset;
type Part = 'videos' | 'downloads' | 'list';

const PARTS: { id: Part; label: string }[] = [
  { id: 'videos', label: 'Videolar' },
  { id: 'downloads', label: 'İndirilen' },
  { id: 'list', label: 'Listem' },
];

export const is4k = (v: Video) => Math.max(v.width, v.height) >= 3840;

function describe(v: Video) {
  const seconds = Math.floor(v.duration);
  const length = seconds >= 60 ? Math.floor(seconds / 60) + ' dk' : seconds + ' sn';
  return length + ' · ' + (is4k(v) ? '4K' : Math.min(v.width, v.height) + 'p');
}

type Line = { key: string; name: string; info?: string; image?: string; open: () => void; item: Item };

export function Library(props: {
  access: boolean | null;
  videos: Video[] | null;
  downloaded: Film[];
  list: Item[];
  picture: (item: Item) => string | undefined;
  onAccess: () => void;
  onPick: () => void;
  onVideo: (video: Video) => void;
  onFilm: (film: Film) => void;
  onItem: (item: Item) => void;
  onMenu: (item: Item) => void;
}) {
  const [part, setPart] = useState<Part>('videos');

  const lines: Line[] =
    part === 'videos'
      ? (props.access ? (props.videos ?? []) : []).map((v) => ({
          key: v.id,
          name: v.filename,
          info: describe(v),
          image: v.uri,
          open: () => props.onVideo(v),
          item: { key: 'lib:' + v.id, name: v.filename, thumb: v.uri, permille: 0 },
        }))
      : part === 'downloads'
        ? props.downloaded.map((film) => ({
            key: film.id,
            name: film.title,
            info: details(film),
            image: cover(film),
            open: () => props.onFilm(film),
            item: { key: filmKey(film), name: film.title, permille: 0 },
          }))
        : props.list.map((item) => ({
            key: item.key,
            name: item.name,
            image: props.picture(item),
            open: () => props.onItem(item),
            item,
          }));

  const empty =
    part === 'videos' && props.access === false ? (
      <Empty text="Telefonundaki videoları göstermek için izin gerekiyor." action="İzin ver" onPress={props.onAccess} />
    ) : (
      <Empty
        text={
          part === 'videos'
            ? props.videos
              ? 'Telefonda video bulunamadı.'
              : 'Yükleniyor…'
            : part === 'downloads'
              ? 'İndirdiğin filmler burada görünür.'
              : 'Bir filme basılı tutup "Listeme ekle"yi seç.'
        }
      />
    );

  return (
    <FlatList
      data={lines}
      keyExtractor={(line) => line.key}
      contentContainerStyle={{ padding: space, paddingBottom: TAB_SPACE }}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={type.title}>Kitaplık</Text>
          <Segmented options={PARTS} value={part} onChange={setPart} />
        </View>
      }
      ListEmptyComponent={empty}
      ListFooterComponent={
        part === 'videos' ? (
          <View style={styles.footer}>
            <ActionButton label="Dosyalardan video seç" onPress={props.onPick} />
          </View>
        ) : undefined
      }
      renderItem={({ item: line }) => (
        <Row
          name={line.name}
          info={line.info}
          image={line.image}
          onPress={line.open}
          onLongPress={() => props.onMenu(line.item)}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  header: { gap: 16, marginBottom: 8 },
  footer: { alignItems: 'center', marginTop: 20 },
});
