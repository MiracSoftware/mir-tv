// Android alt menüsü: modülümüzdeki yerel, yüzen ve sürüklenebilen hap.
import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { PillTabBar } from '../../modules/mirtv/PillTabBar';
import { colors } from '../theme';
import { useScreenInsets } from './insets';
import { ShellProps, TabId } from './types';

const TABS: { id: TabId; label: string }[] = [
  { id: 'izle', label: 'İzle' },
  { id: 'kesfet', label: 'Keşfet' },
  { id: 'kitaplik', label: 'Kitaplık' },
];

/** Yüzen menünün altında kalmaması için içeriğe bırakılan boşluk. */
export const TAB_SPACE = 104;

export function Shell(props: ShellProps) {
  const insets = useScreenInsets();
  const index = TABS.findIndex((tab) => tab.id === props.selected);
  const visited = useRef(new Set<TabId>());
  visited.current.add(props.selected);
  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }]}>
      {TABS.filter((tab) => visited.current.has(tab.id)).map((tab) => (
        <View key={tab.id} style={tab.id === props.selected ? styles.page : styles.hidden}>
          {props.render(tab.id)}
        </View>
      ))}
      <View style={[styles.bar, { bottom: insets.bottom + 12 }]} pointerEvents="box-none">
        <PillTabBar
          items={TABS.map((tab) => tab.label)}
          selected={index}
          onSelect={(next) => props.onSelect(TABS[next].id)}
          style={styles.pill}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  page: { flex: 1 },
  hidden: { display: 'none' },
  bar: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pill: { width: 300, height: 64 },
});
