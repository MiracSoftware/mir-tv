// TMDB filminin sayfası: özet, fragman ve Türkiye'de yasal olarak nerede izlenebildiği.
import { Image } from 'expo-image';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';

import { Empty, Sheet } from '../kit/common';
import { ActionButton } from '../kit/controls';
import { colors, type } from '../theme';
import { details, Movie, MovieDetails, Provider } from '../tmdb';

function Providers(props: { title: string; items: Provider[] }) {
  if (!props.items.length) return null;
  return (
    <View style={styles.group}>
      <Text style={type.note}>{props.title}</Text>
      {props.items.map((provider) => (
        <View key={provider.name} style={styles.provider}>
          <Image source={provider.logo} style={styles.logo} />
          <Text style={type.body}>{provider.name}</Text>
        </View>
      ))}
    </View>
  );
}

export function MovieSheet(props: { movie: Movie; tmdbKey: string; onClose: () => void }) {
  const { movie, tmdbKey } = props;
  const [found, setFound] = useState<MovieDetails | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    details(movie.id, tmdbKey)
      .then(setFound)
      .catch((error) => {
        console.warn('film bilgisi alınamadı', error);
        setFailed(true);
      });
  }, [movie.id, tmdbKey]);

  useEffect(load, [load]);

  const facts = [
    movie.year,
    found?.minutes ? found.minutes + ' dk' : '',
    movie.rating ? '★ ' + movie.rating.toFixed(1) : '',
  ].filter(Boolean);
  const watch = found?.watch;
  const nowhere = watch && !watch.free.length && !watch.stream.length && !watch.rent.length;

  return (
    <Sheet onClose={props.onClose}>
      <View style={styles.body}>
        <Image source={found?.backdrop ?? movie.poster} style={styles.backdrop} contentFit="cover" />
        <View>
          <Text style={type.title}>{movie.title}</Text>
          <Text style={type.note}>{facts.join(' · ')}</Text>
        </View>
        {failed && <Empty text="Film bilgisi alınamadı." action="Tekrar dene" onPress={load} />}
        {!found && !failed && <ActivityIndicator color={colors.accent} />}
        {found && (
          <>
            {found.trailer && (
              <ActionButton primary wide label="Fragmanı izle" onPress={() => Linking.openURL(found.trailer!)} />
            )}
            <Text style={type.body}>{found.overview || 'Bu film için Türkçe özet yok.'}</Text>
            <Text style={type.heading}>Nerede izlenir</Text>
            <Providers title="Ücretsiz" items={found.watch.free} />
            <Providers title="Abonelikle" items={found.watch.stream} />
            <Providers title="Kiralık ya da satılık" items={found.watch.rent} />
            {nowhere && <Text style={type.note}>Türkiye için yasal bir izleme seçeneği görünmüyor.</Text>}
            {found.watch.link && (
              <ActionButton wide label="Seçenekleri aç" onPress={() => Linking.openURL(found.watch.link!)} />
            )}
            <Text style={styles.source}>İzleme bilgisi: JustWatch · Film bilgisi: TMDB</Text>
          </>
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 14 },
  backdrop: { width: '100%', aspectRatio: 16 / 9, borderRadius: 14, backgroundColor: colors.surface },
  group: { gap: 8 },
  provider: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 36, height: 36, borderRadius: 8, backgroundColor: colors.surface },
  source: { ...type.note, fontSize: 12 },
});
