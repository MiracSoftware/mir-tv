import { ReactNode } from 'react';

export type SegmentedProps<T extends string> = {
  options: { id: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

export type ActionProps = {
  label: string;
  onPress: () => void;
  /** Ekrandaki ana eylem. */
  primary?: boolean;
  /** Satırı doldurur. */
  wide?: boolean;
};

export type TabId = 'izle' | 'kesfet' | 'kitaplik';

export type ShellProps = {
  selected: TabId;
  onSelect: (tab: TabId) => void;
  render: (tab: TabId) => ReactNode;
};
