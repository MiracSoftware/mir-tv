import { useEffect, useState } from 'react';
import { AccessibilityInfo, useWindowDimensions } from 'react-native';

import Mirtv, { Insets } from '../../modules/mirtv';

/** Kenar boşlukları; ekran döndükçe yeniden ölçülür. */
export function useScreenInsets() {
  const { width, height } = useWindowDimensions();
  const [insets, setInsets] = useState<Insets>({ top: 0, bottom: 0, left: 0, right: 0 });
  useEffect(() => {
    const read = () => Mirtv.insets().then(setInsets);
    read();
    // İlk açılışta pencere ölçüleri biraz geç gelebilir.
    const later = setTimeout(read, 500);
    return () => clearTimeout(later);
  }, [width, height]);
  return insets;
}

/** Sistemde hareket azaltma açık mı. */
export function useReduceMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => subscription.remove();
  }, []);
  return reduced;
}
