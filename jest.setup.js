// Tests run as Expo Go does: the on-device text recognition module is absent,
// so label reading stays hidden unless a test turns it on explicitly. Calling
// the library without the module fails, the same as on a device.
jest.mock('@react-native-ml-kit/text-recognition', () => ({
  __esModule: true,
  default: {
    recognize: jest.fn(() =>
      Promise.reject(new Error('Text recognition is not linked in tests.')),
    ),
  },
}));

// Screens and controls read the phone's safe-area insets, which only a
// provider at the app's root supplies. The library's mock answers zero insets
// without one, and the insets a test wraps it in through SafeAreaProvider's
// initialMetrics. Its hooks are rewrapped as plain functions so that suites
// calling jest.resetAllMocks() do not wipe them.
jest.mock('react-native-safe-area-context', () => {
  const mock = jest.requireActual(
    'react-native-safe-area-context/jest/mock',
  ).default;
  const insets = mock.useSafeAreaInsets.getMockImplementation();
  const frame = mock.useSafeAreaFrame.getMockImplementation();

  return {
    ...mock,
    useSafeAreaInsets: () => insets(),
    useSafeAreaFrame: () => frame(),
  };
});

// Which status bar icons a screen asks for depends on the navigator's focus,
// which tests rarely render. FocusedStatusBar has its own test.
jest.mock('@/components/ui/shared/FocusedStatusBar', () => ({
  FocusedStatusBar: () => null,
}));

// The keyboard library is native; its own mock stands in for it under Jest.
jest.mock('react-native-keyboard-controller', () =>
  jest.requireActual('react-native-keyboard-controller/jest'),
);
