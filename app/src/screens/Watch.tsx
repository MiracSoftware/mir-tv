// İzle: kalınan yer ve yasal olarak ücretsiz filmler.
import { useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { cover, Film, FILMS } from '../films';
import { Empty, Poster } from '../kit/common';
import { ActionButton, Segmented } from '../kit/controls';
import { TAB_SPACE } from '../kit/shell';
import { Item, Saved } from '../store';
import { space, type } from '../theme';

type Filter = 'all' | 'hd' | '4k' | 'tr';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Tümü' },
  { id: 'hd', label: 'HD' },
  { id: '4k', label: '4K' },
  { id: 'tr', label: 'Dublaj' },
];

// Bu katalogdaki filmlerin hiçbirinde Türkçe dublaj yok; süzgeç bunu açıkça söyler.
const matches: Record<Filter, (film: Film) => boolean> = {
  all: () => true,
  hd: (film) => film.width >= 1280,
  '4k': (film) => film.width >= 3800,
  tr: () => false,
};

export function Watch(props: {
  saved: Saved;
  update?: string;
  updating: string | null;
  onUpdate: () => void;
  onSettings: () => void;
  onFilm: (film: Film) => void;
  onItem: (item: Item) => void;
  onMenu: (item: Item) => void;
  picture: (item: Item) => string | undefined;
  onTurkish: () => void;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const { width } = useWindowDimensions();
  const column = (width - space * 2 - 12) / 2;
  const films = FILMS.filter(matches[filter]);

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Text style={type.title}>İzle</Text>
        <ActionButton label="Ayarlar" onPress={props.onSettings} />
      </View>
      {props.update && (
        <ActionButton
          primary
          wide
          label={props.updating ?? `Yeni sürüm ${props.update} · Güncelle`}
          onPress={props.onUpdate}
        />
      )}
      {props.saved.recent.length > 0 && (
        <View style={styles.section}>
          <Text style={type.heading}>Kaldığın yer</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.bleed}
            contentContainerStyle={styles.strip}>
            {props.saved.recent.map((item) => (
              <View key={item.key} style={styles.recent}>
                <Poster
                  name={item.name}
                  image={props.picture(item)}
                  ratio={16 / 9}
                  permille={item.permille}
                  onPress={() => props.onItem(item)}
                  onLongPress={() => props.onMenu(item)}
                />
              </View>
            ))}
          </ScrollView>
        </View>
      )}
      <View style={styles.section}>
        <Text style={type.heading}>Ücretsiz filmler</Text>
        <Segmented options={FILTERS} value={filter} onChange={setFilter} />
      </View>
    </View>
  );

  return (
    <FlatList
      data={films}
      numColumns={2}
      keyExtractor={(film) => film.id}
      columnWrapperStyle={styles.columns}
      contentContainerStyle={{ padding: space, paddingBottom: TAB_SPACE }}
      ListHeaderComponent={header}
      ListEmptyComponent={
        <Empty
          text={'Bu katalogda Türkçe dublajlı film yok.\nTürkçe çekilmiş filmlere Keşfet\'ten bakabilirsin.'}
          action="Keşfet'i aç"
          onPress={props.onTurkish}
        />
      }
      renderItem={({ item: film }) => (
        <View style={{ width: column }}>
          <Poster
            name={film.title}
            info={film.year + ' · ' + film.minutes + ' dk'}
            image={cover(film)}
            ratio={16 / 10}
            badge={film.width >= 3800 ? '4K' : film.width >= 1280 ? 'HD' : undefined}
            onPress={() => props.onFilm(film)}
            onLongPress={() => props.onMenu({ key: 'film:' + film.id, name: film.title, permille: 0 })}
          />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  header: { gap: 20, marginBottom: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  section: { gap: 12 },
  bleed: { marginHorizontal: -space },
  strip: { gap: 12, paddingHorizontal: space },
  recent: { width: 220 },
  columns: { gap: 12, marginBottom: 16 },
});
