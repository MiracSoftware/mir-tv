import { requireNativeModule } from 'expo';

export type PlayOptions = {
  uri: string;
  key?: string;
  title?: string;
  urls?: string[];
  labels?: string[];
  quality?: number;
  startPermille?: number;
};

export type NativeDownloadState = {
  done: boolean;
  failed: boolean;
  percent: number;
  uri: string | null;
};

export type Insets = { top: number; bottom: number; left: number; right: number };

type MirtvModule = {
  insets(): Promise<Insets>;
  play(options: PlayOptions): Promise<void>;
  takeProgress(): string | null;
  // Yalnızca Android:
  takeLegacyData(): { recent: string | null; list: string | null };
  download(key: string, url: string, title: string, path: string): void;
  downloadUpdate(url: string, fileName: string): void;
  downloadState(key: string): NativeDownloadState | null;
  removeDownload(key: string): void;
  installUpdate(): boolean;
};

export default requireNativeModule<MirtvModule>('Mirtv');
