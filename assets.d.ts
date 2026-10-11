declare module '*.svg' {
  import type { FC } from 'react';
  import type { SvgProps } from 'react-native-svg';

  const content: FC<SvgProps>;
  export default content;
}

/**
 * Expo declares image modules through the generated expo-env.d.ts, which is
 * gitignored, so CI would typecheck without it. Declaring them here keeps the
 * check self-contained.
 */
declare module '*.png' {
  import type { ImageSourcePropType } from 'react-native';

  const content: ImageSourcePropType;
  export default content;
}
