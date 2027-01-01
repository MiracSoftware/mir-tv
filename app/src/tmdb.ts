// TMDB kataloğu: yalnızca film bilgisi (afiş, özet, fragman, yasal olarak nerede izlendiği).
// Anahtarı kullanıcı kendi TMDB hesabından alır; yalnızca telefonda saklanır.
import AsyncStorage from '@react-native-async-storage/async-storage';

const BASE = 'https://api.themoviedb.org/3';
const STORAGE = 'tmdbKey';

export const image = (path: string | null | undefined, size: 'w92' | 'w342' | 'w780') =>
  path ? `https://image.tmdb.org/t/p/${size}${path}` : undefined;

export type Movie = { id: number; title: string; year: string; poster?: string; rating: number };
export type Provider = { name: string; logo?: string };
export type MovieDetails = Movie & {
  overview: string;
  backdrop?: string;
  minutes: number;
  trailer?: string;
  watch: { link?: string; free: Provider[]; stream: Provider[]; rent: Provider[] };
};
export type Kind = 'popular' | 'free' | 'turkish';

export const loadKey = async () => (await AsyncStorage.getItem(STORAGE)) ?? '';

async function get(path: string, params: Record<string, string>, key: string): Promise<any> {
  // v4 "okuma erişim belirteci" başlıkta, kısa v3 anahtarı adreste gider.
  const token = key.startsWith('eyJ');
  const query = Object.entries({ language: 'tr-TR', ...params, ...(token ? {} : { api_key: key }) })
    .map(([name, value]) => name + '=' + encodeURIComponent(value))
    .join('&');
  const response = await fetch(`${BASE}${path}?${query}`, {
    headers: token ? { Authorization: 'Bearer ' + key } : {},
  });
  if (!response.ok) throw new Error('TMDB ' + response.status);
  return response.json();
}

/** Anahtarı dener; geçerliyse saklar. Boş anahtar kaydı siler. */
export async function saveKey(key: string) {
  const value = key.trim();
  if (!value) return AsyncStorage.removeItem(STORAGE);
  await get('/configuration', {}, value);
  await AsyncStorage.setItem(STORAGE, value);
}

const movie = (m: any): Movie => ({
  id: m.id,
  title: m.title,
  year: String(m.release_date ?? '').slice(0, 4),
  poster: image(m.poster_path, 'w342'),
  rating: m.vote_average ?? 0,
});

export async function list(kind: Kind, query: string, page: number, key: string) {
  const common = { page: String(page), include_adult: 'false' };
  let result;
  if (query.trim()) {
    result = await get('/search/movie', { ...common, query: query.trim() }, key);
  } else if (kind === 'popular') {
    result = await get('/movie/popular', { ...common, region: 'TR' }, key);
  } else {
    const filter: Record<string, string> =
      kind === 'free'
        ? { watch_region: 'TR', with_watch_monetization_types: 'free|ads' }
        : { with_original_language: 'tr' };
    result = await get('/discover/movie', { ...common, ...filter, sort_by: 'popularity.desc' }, key);
  }
  return { movies: (result.results as any[]).map(movie), pages: result.total_pages as number };
}

const providers = (items: any[] | undefined): Provider[] =>
  (items ?? []).map((p) => ({ name: p.provider_name, logo: image(p.logo_path, 'w92') }));

export async function details(id: number, key: string): Promise<MovieDetails> {
  const m = await get(
    '/movie/' + id,
    { append_to_response: 'videos,watch/providers', include_video_language: 'tr,en' },
    key,
  );
  const videos = (m.videos?.results ?? []).filter((v: any) => v.site === 'YouTube' && v.type === 'Trailer');
  const trailer = videos.find((v: any) => v.iso_639_1 === 'tr') ?? videos[0];
  const watch = m['watch/providers']?.results?.TR ?? {};
  return {
    ...movie(m),
    overview: m.overview ?? '',
    backdrop: image(m.backdrop_path, 'w780'),
    minutes: m.runtime ?? 0,
    trailer: trailer ? 'https://www.youtube.com/watch?v=' + trailer.key : undefined,
    watch: {
      link: watch.link,
      free: providers([...(watch.free ?? []), ...(watch.ads ?? [])]),
      stream: providers(watch.flatrate),
      rent: providers([...(watch.rent ?? []), ...(watch.buy ?? [])]),
    },
  };
}
