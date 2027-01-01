// Film indirme. Android'de sistemin indirme yöneticisi, iOS'ta expo-file-system kullanılır.
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

import Mirtv, { NativeDownloadState } from '../modules/mirtv';
import { Film, filmKey, Quality } from './films';

export type DownloadState = NativeDownloadState | null;

const folder = () => FileSystem.documentDirectory + 'films/';
const target = (film: Film) => folder() + film.id + '.mp4';

/** iOS'ta süren indirmeler. */
const running = new Map<string, { percent: number; failed: boolean; cancel: () => void }>();

export async function downloadState(film: Film): Promise<DownloadState> {
  if (Platform.OS === 'android') return Mirtv.downloadState(filmKey(film));
  const job = running.get(film.id);
  if (job) return { done: false, failed: job.failed, percent: job.percent, uri: null };
  const info = await FileSystem.getInfoAsync(target(film));
  return info.exists ? { done: true, failed: false, percent: 100, uri: target(film) } : null;
}

export async function startDownload(film: Film, quality: Quality) {
  if (Platform.OS === 'android') {
    const path = 'MirTV/' + film.id + '-' + quality.label + '.mp4';
    Mirtv.download(filmKey(film), quality.url, film.title, path);
    return;
  }
  await FileSystem.makeDirectoryAsync(folder(), { intermediates: true });
  const part = target(film) + '.part';
  const task = FileSystem.createDownloadResumable(quality.url, part, {}, (progress) => {
    const total = progress.totalBytesExpectedToWrite;
    if (total > 0) job.percent = Math.floor((progress.totalBytesWritten * 100) / total);
  });
  const job = {
    percent: 0,
    failed: false,
    cancel: () => {
      task.cancelAsync().catch(() => {});
    },
  };
  running.set(film.id, job);
  task
    .downloadAsync()
    .then(async (result) => {
      // İptal edildiyse ya da yerine yenisi başladıysa dokunulmaz.
      if (running.get(film.id) !== job) return;
      if (!result || result.status >= 300) {
        job.failed = true;
        return;
      }
      await FileSystem.moveAsync({ from: part, to: target(film) });
      running.delete(film.id);
    })
    .catch((error) => {
      console.warn('indirme başarısız', error);
      job.failed = true;
    });
}

/** İndirmeyi durdurur ve dosyasını siler. */
export async function removeDownload(film: Film) {
  if (Platform.OS === 'android') {
    Mirtv.removeDownload(filmKey(film));
    return;
  }
  running.get(film.id)?.cancel();
  running.delete(film.id);
  await FileSystem.deleteAsync(target(film), { idempotent: true });
  await FileSystem.deleteAsync(target(film) + '.part', { idempotent: true });
}
