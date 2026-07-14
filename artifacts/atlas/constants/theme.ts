import { Dimensions } from 'react-native';

export const UI = {
  radius: 16, // The mathmatically perfect radius everywhere
  padding: {
    screen: 20, // Horizontal breathing room
    card: 16,
  },
  spacing: {
    xs: 8,
    sm: 12,
    md: 16,
    lg: 24,
    xl: 32,
  },
  shadow: {
    // Soft, low-opacity shadows that feel attached to screen
    card: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.05,
      shadowRadius: 12,
      elevation: 2,
    },
    fab: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.1,
      shadowRadius: 16,
      elevation: 4,
    }
  },
  border: {
    width: 1,
  }
};

export const Fonts = {
  // Switzer for Headings
  Heading: {
    regular: 'Switzer-Regular',
    medium: 'Switzer-Regular',
    semiBold: 'Switzer-Regular',
    bold: 'Switzer-Regular',
  },
  // Inter for Body
  Body: {
    regular: 'Inter_400Regular',
    medium: 'Inter_400Regular',
    semiBold: 'Inter_400Regular',
    bold: 'Inter_400Regular',
  },
  Size: {
    title: 24,
    section: 18,
    body: 16,
    meta: 13,
  }
};
