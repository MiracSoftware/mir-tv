// Güncelleme sistemi: GitHub'daki release'lerde bu platform için daha yeni sürüm arar.
// Etiketler "android-v1.2.3" ve "ios-v1.2.3" biçimindedir.
import { Linking, Platform } from 'react-native';

import app from '../app.json';
import Mirtv from '../modules/mirtv';

const REPO = 'MiracSoftware/mir-tv';

export const VERSION: string = app.expo.version;

export type Update = { version: string; page: string; file: string | null };

function newer(a: string, b: string) {
  const left = a.split('.').map(Number);
  const right = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if ((left[i] ?? 0) !== (right[i] ?? 0)) return (left[i] ?? 0) > (right[i] ?? 0);
  }
  return false;
}

/** Daha yeni sürüm yoksa null. Ulaşılamazsa hata fırlatır. */
export async function findUpdate(): Promise<Update | null> {
  const response = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=50`, {
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (!response.ok) throw new Error('GitHub ' + response.status);
  const releases: any[] = await response.json();
  const prefix = Platform.OS + '-v';
  const extension = Platform.OS === 'android' ? '.apk' : '.ipa';
  let best: Update | null = null;
  for (const release of releases) {
    if (release.draft || release.prerelease || !release.tag_name.startsWith(prefix)) continue;
    const version = release.tag_name.slice(prefix.length);
    if (!newer(version, best?.version ?? VERSION)) continue;
    const asset = release.assets.find((a: any) => a.name.endsWith(extension));
    best = { version, page: release.html_url, file: asset?.browser_download_url ?? null };
  }
  return best;
}

/**
 * Android: yeni APK'yı indirir ve kurulum ekranını açar.
 * iOS kendini kuramaz; release sayfası açılır.
 */
export async function installUpdate(update: Update, progress: (percent: number) => void) {
  if (Platform.OS !== 'android' || !update.file) {
    await Linking.openURL(update.page);
    return;
  }
  Mirtv.downloadUpdate(update.file, `mir-tv-${update.version}.apk`);
  for (;;) {
    await new Promise((resolve) => setTimeout(resolve, 700));
    const state = Mirtv.downloadState('__update');
    if (!state || state.failed) throw new Error('indirilemedi');
    if (state.done) break;
    progress(state.percent);
  }
  if (!Mirtv.installUpdate()) throw new Error('kurulum açılamadı');
}
