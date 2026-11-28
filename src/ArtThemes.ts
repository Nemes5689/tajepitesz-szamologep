import type { ImageSourcePropType } from 'react-native';

export const baseColors = {
  background: '#FFF7FA',
  paper: '#FFFCFD',
  blush: '#F9DDE7',
  rule: '#EBD0DA',
  primary: '#8C2852',
  ink: '#34212B',
  muted: '#745161',
  sage: '#4F6859',
};

type ArtTab = 'calculator' | 'converter' | 'landscape';

export type ArtTheme = {
  name: string;
  colors: typeof baseColors;
  art: Record<ArtTab, ImageSourcePropType>;
};

export const artThemes: ArtTheme[] = [
  {
    name: 'Pasztell kert',
    colors: baseColors,
    art: {
      calculator: require('../assets/art/03.jpg'),
      converter: require('../assets/art/13.jpg'),
      landscape: require('../assets/art/07.jpg'),
    },
  },
  {
    name: 'Holdfény',
    colors: {
      ...baseColors, background: '#FAF7FF', paper: '#FEFCFF', blush: '#ECE2FA',
      rule: '#DDD0EC', primary: '#59377F', ink: '#30243F', muted: '#62546F',
    },
    art: {
      calculator: require('../assets/art/01.jpg'),
      converter: require('../assets/art/02.jpg'),
      landscape: require('../assets/art/05.jpg'),
    },
  },
  {
    name: 'Arany udvar',
    colors: {
      ...baseColors, background: '#FFF9ED', paper: '#FFFDF7', blush: '#F4E6BF',
      rule: '#E9D9AC', primary: '#774914', ink: '#3B2B19', muted: '#6C5434',
    },
    art: {
      calculator: require('../assets/art/08.jpg'),
      converter: require('../assets/art/09.jpg'),
      landscape: require('../assets/art/10.jpg'),
    },
  },
  {
    name: 'Virágzás',
    colors: {
      ...baseColors, background: '#FFF5F5', paper: '#FFFDFD', blush: '#FAD9DF',
      rule: '#ECCBCF', primary: '#8C3243', ink: '#3D2228', muted: '#76525B',
    },
    art: {
      calculator: require('../assets/art/06.jpg'),
      converter: require('../assets/art/04.jpg'),
      landscape: require('../assets/art/11.jpg'),
    },
  },
  {
    name: 'Gyógynövénykert',
    colors: {
      ...baseColors, background: '#F4F8F2', paper: '#FCFEFA', blush: '#DCECDD',
      rule: '#C9DCCB', primary: '#2F5D45', ink: '#24372C', muted: '#4A6654',
    },
    art: {
      calculator: require('../assets/art/12.jpg'),
      converter: require('../assets/art/03.jpg'),
      landscape: require('../assets/art/07.jpg'),
    },
  },
];
