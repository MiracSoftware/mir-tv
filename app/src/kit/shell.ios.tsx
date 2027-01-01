// iPhone alt menüsü: sistemin kendi TabView'u. iOS 26'dan itibaren yüzen hap biçimindedir
// ve parmakla sürükleyerek sekme değiştirilir.
import { Host, RNHostView, TabView } from '@expo/ui/swift-ui';
import { tint } from '@expo/ui/swift-ui/modifiers';
import { View } from 'react-native';

import { colors } from '../theme';
import { ShellProps, TabId } from './types';

const TABS = [
  { id: 'izle', label: 'İzle', icon: 'play.rectangle.fill' },
  { id: 'kesfet', label: 'Keşfet', icon: 'sparkles' },
  { id: 'kitaplik', label: 'Kitaplık', icon: 'square.stack.fill' },
] as const;

/** Yüzen menünün altında kalmaması için içeriğe bırakılan boşluk. */
export const TAB_SPACE = 24;

export function Shell(props: ShellProps) {
  return (
    <Host style={{ flex: 1, backgroundColor: colors.bg }} colorScheme="dark">
      <TabView
        selection={props.selected}
        onSelectionChange={(id) => props.onSelect(id as TabId)}
        modifiers={[tint(colors.accent)]}>
        {TABS.map((tab) => (
          <TabView.Tab key={tab.id} value={tab.id} label={tab.label} systemImage={tab.icon}>
            <RNHostView>
              <View style={{ flex: 1, backgroundColor: colors.bg }}>{props.render(tab.id)}</View>
            </RNHostView>
          </TabView.Tab>
        ))}
      </TabView>
    </Host>
  );
}
