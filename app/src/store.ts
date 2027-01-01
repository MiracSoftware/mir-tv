// "İzlemeye devam et" ve "Listem" kayıtları; yalnızca telefonda tutulur.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import Mirtv, { PlayOptions } from '../modules/mirtv';

export type Item = {
  /** "film:<id>" ya da "lib:<videoId>" */
  key: string;
  name: string;
  /** Telefondaki videonun küçük resim adresi. */
  thumb?: string;
  /** Binde olarak izlenen kısım. */
  permille: number;
};

export type Saved = { recent: Item[]; list: Item[] };

const STORAGE = 'saved';
const RECENT_LIMIT = 12;

let saved: Saved = { recent: [], list: [] };

export async function loadSaved(): Promise<Saved> {
  const text = await AsyncStorage.getItem(STORAGE);
  if (text) saved = JSON.parse(text);
  else importLegacy();
  await collectProgress();
  return saved;
}

/** React öncesi Android sürümünün film kayıtlarını taşır. */
function importLegacy() {
  if (Platform.OS !== 'android') return;
  const old = Mirtv.takeLegacyData();
  const films = (json: string | null): Item[] =>
    (JSON.parse(json ?? '[]') as { uri: string; name: string; progress?: number }[])
      .filter((item) => item.uri.startsWith('film:'))
      .map((item) => ({ key: item.uri, name: item.name, permille: item.progress ?? 0 }));
  saved = { recent: films(old.recent), list: films(old.list) };
}

function persist(next: Saved) {
  saved = next;
  AsyncStorage.setItem(STORAGE, JSON.stringify(next)).catch((error) =>
    console.warn('kayıt yazılamadı', error),
  );
  return saved;
}

/** Oynatıcının bıraktığı kalınan yeri kaydeder. Neredeyse biten video listeden düşer. */
export async function collectProgress(thumb?: string): Promise<Saved> {
  const pending = Mirtv.takeProgress();
  if (!pending) return saved;
  const { key, name, permille } = JSON.parse(pending) as Item;
  // Dosyalardan seçilen videolar sonradan açılamayabilir; kaydedilmez.
  if (!key.startsWith('film:') && !key.startsWith('lib:')) return saved;
  const old = saved.recent.find((item) => item.key === key);
  const rest = saved.recent.filter((item) => item.key !== key);
  if (permille < 980) rest.unshift({ key, name, permille, thumb: thumb ?? old?.thumb });
  return persist({ ...saved, recent: rest.slice(0, RECENT_LIMIT) });
}

export function toggleList(item: Item): Saved {
  const without = saved.list.filter((other) => other.key !== item.key);
  const list = without.length === saved.list.length ? [item, ...saved.list] : without;
  return persist({ ...saved, list });
}

/** Videoyu oynatır; oynatıcı kapanınca güncel kayıtları döndürür. */
export async function play(options: PlayOptions, thumb?: string): Promise<Saved> {
  const startPermille = saved.recent.find((item) => item.key === options.key)?.permille ?? 0;
  await Mirtv.play({ ...options, startPermille });
  return collectProgress(thumb);
}
