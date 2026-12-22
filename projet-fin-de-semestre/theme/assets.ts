import type { ImageSourcePropType } from 'react-native';
import type { MedicationForm } from '../db/types';

export const uiAssets = {
  heroBottle: require('../assets/ui/hero_bottle.png') as ImageSourcePropType,
  heroCross: require('../assets/ui/hero_cross.png') as ImageSourcePropType,
  bottle: require('../assets/ui/bottle.png') as ImageSourcePropType,
  capsule: require('../assets/ui/capsule.png') as ImageSourcePropType,
  water: require('../assets/ui/water.png') as ImageSourcePropType,
  pills: require('../assets/ui/pills.png') as ImageSourcePropType,
  camera: require('../assets/ui/camera.png') as ImageSourcePropType,
  pillbox: require('../assets/ui/pillbox.png') as ImageSourcePropType,
  calendar: require('../assets/ui/calendar.png') as ImageSourcePropType,
  checkCapsule: require('../assets/ui/check_capsule.png') as ImageSourcePropType,
  alarmCapsule: require('../assets/ui/alarm_capsule.png') as ImageSourcePropType,
  ring: require('../assets/ui/ring.png') as ImageSourcePropType,
  notepad: require('../assets/ui/notepad.png') as ImageSourcePropType,
  plusBadge: require('../assets/ui/plus_badge.png') as ImageSourcePropType,
} as const;

export const medicationFormMeta: Record<
  MedicationForm,
  { label: string; unitHint: string; image: ImageSourcePropType }
> = {
  capsule: {
    label: 'Gélule',
    unitHint: '1 gélule',
    image: uiAssets.capsule,
  },
  tablet: {
    label: 'Comprimé',
    unitHint: '1 comprimé',
    image: uiAssets.pills,
  },
  bottle: {
    label: 'Flacon / Sirop',
    unitHint: '1 dose',
    image: uiAssets.bottle,
  },
  pillbox: {
    label: 'Pilulier',
    unitHint: '1 prise',
    image: uiAssets.pillbox,
  },
};

export const medicationForms: MedicationForm[] = ['capsule', 'tablet', 'bottle', 'pillbox'];
