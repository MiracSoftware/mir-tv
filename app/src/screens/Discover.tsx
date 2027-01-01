// Keşfet: TMDB kataloğu. Film bilgisi ve yasal olarak nerede izlenebileceği.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { Empty, Poster } from '../kit/common';
import { Segmented } from '../kit/controls';
import { TAB_SPACE } from '../kit/shell';
import { colors, space, type } from '../theme';
import { Kind, list, Movie } from '../tmdb';

const KINDS: { id: Kind; label: string }[] = [
  { id: 'popular', label: 'Popüler' },
  { id: 'free', label: 'Ücretsiz' },
  { id: 'turkish', label: 'Türkçe' },
];

export function Discover(props: {
  tmdbKey: string;
  kind: Kind;
  onKind: (kind: Kind) => void;
  onSettings: () => void;
  onMovie: (movie: Movie) => void;
}) {
  const { tmdbKey, kind } = props;
  const [query, setQuery] = useState('');
  const [movies, setMovies] = useState<Movie[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const page = useRef({ next: 1, last: 1, busy: false, request: 0 });
  const { width } = useWindowDimensions();
  const column = (width - space * 2 - 20) / 3;

  const load = useCallback(
    async (reset: boolean) => {
      const current = page.current;
      if (!tmdbKey || (!reset && (current.busy || current.next > current.last))) return;
      if (reset) {
        current.next = 1;
        current.request++;
        setMovies([]);
        setState('loading');
      }
      // Yazarken eski aramanın geç gelen yanıtı yenisinin üstüne yazmasın.
      const request = current.request;
      current.busy = true;
      try {
        const result = await list(kind, query, current.next, tmdbKey);
        if (request !== current.request) return;
        current.next++;
        current.last = result.pages;
        setMovies((old) => [...old, ...result.movies.filter((m) => !old.some((o) => o.id === m.id))]);
        setState('ready');
      } catch (error) {
        console.warn('katalog alınamadı', error);
        if (request === current.request) setState('error');
      }
      if (request === current.request) current.busy = false;
    },
    [tmdbKey, kind, query],
  );

  useEffect(() => {
    const timer = setTimeout(() => load(true), query ? 350 : 0);
    return () => clearTimeout(timer);
  }, [load, query]);

  const header = (
    <View style={styles.header}>
      <Text style={type.title}>Keşfet</Text>
      {!!tmdbKey && (
        <>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Film ara"
            placeholderTextColor={colors.mute}
            returnKeyType="search"
            clearButtonMode="while-editing"
            keyboardAppearance="dark"
            style={styles.search}
          />
          {!query && <Segmented options={KINDS} value={kind} onChange={props.onKind} />}
        </>
      )}
    </View>
  );

  const empty = !tmdbKey ? (
    <Empty
      text={'Bütün filmlerin afişi, özeti, fragmanı ve nerede izlendiği için ücretsiz bir TMDB anahtarı gerekiyor.'}
      action="Anahtarı ekle"
      onPress={props.onSettings}
    />
  ) : state === 'loading' ? (
    <ActivityIndicator color={colors.accent} style={styles.spinner} />
  ) : state === 'error' ? (
    <Empty text="Katalog alınamadı. Bağlantını ve anahtarını kontrol et." action="Tekrar dene" onPress={() => load(true)} />
  ) : (
    <Empty text="Film bulunamadı." />
  );

  return (
    <FlatList
      data={tmdbKey ? movies : []}
      numColumns={3}
      keyExtractor={(m) => String(m.id)}
      columnWrapperStyle={styles.columns}
      contentContainerStyle={{ padding: space, paddingBottom: TAB_SPACE }}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={
        tmdbKey ? <Text style={[type.note, styles.credit]}>Veriler TMDB'den. Mir TV, TMDB tarafından onaylanmış değildir.</Text> : undefined
      }
      onEndReached={() => state === 'ready' && load(false)}
      onEndReachedThreshold={1.5}
      renderItem={({ item }) => (
        <View style={{ width: column }}>
          <Poster
            name={item.title}
            info={item.year}
            image={item.poster}
            ratio={2 / 3}
            onPress={() => props.onMovie(item)}
          />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  header: { gap: 14, marginBottom: 16 },
  search: {
    backgroundColor: colors.surface2,
    color: colors.ink,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
  },
  columns: { gap: 10, marginBottom: 16 },
  spinner: { marginTop: 48 },
  credit: { textAlign: 'center', marginTop: 12 },
});
