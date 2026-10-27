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
