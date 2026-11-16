import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { AdSlot } from '@/components/ui/ads/AdSlot';
import { adsSupport, loadAdsModule } from '@/services/ads/adSupport';
import { AD_SLOTS_ENABLED } from '@/services/ads/adUnits';

jest.mock('@/services/ads/adSupport', () => ({
  adsSupport: jest.fn(),
  loadAdsModule: jest.fn(),
}));

const mockSupport = jest.mocked(adsSupport);
const mockLoad = jest.mocked(loadAdsModule);

function bannerModule() {
  return {
    BannerAd: ({ unitId }: { unitId: string }) => <Text>{unitId}</Text>,
    BannerAdSize: { ANCHORED_ADAPTIVE_BANNER: 'anchored' },
  } as unknown as ReturnType<typeof loadAdsModule>;
}

describe('AdSlot', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSupport.mockReturnValue({ available: true });
    mockLoad.mockReturnValue(bannerModule());
  });

  it('says what it is, above the frame and not inside it', async () => {
    await render(<AdSlot slot="home" />);

    expect(screen.getByText('Publicidade')).toBeTruthy();
  });

  /**
   * A development bundle must never ask for a real unit: the taps would be
   * counted as revenue, which is how an AdMob account gets closed.
   */
  it('asks for the test unit in development', async () => {
    await render(<AdSlot slot="home" />);

    expect(
      screen.getByText('ca-app-pub-3940256099942544/6300978111'),
    ).toBeTruthy();
  });

  /**
   * Nothing renders, label included. An empty frame saying PUBLICIDADE
   * promises an ad the screen cannot show.
   */
  it.each([['web'], ['expo-go'], ['native-module-missing']] as const)(
    'renders nothing at all when ads are unavailable (%s)',
    async (reason) => {
      mockSupport.mockReturnValue({ available: false, reason });

      await render(<AdSlot slot="home" />);

      expect(screen.queryByText('Publicidade')).toBeNull();
    },
  );

  it('renders nothing when the slot is switched off', async () => {
    const was = AD_SLOTS_ENABLED.home;
    AD_SLOTS_ENABLED.home = false;

    await render(<AdSlot slot="home" />);

    expect(screen.queryByText('Publicidade')).toBeNull();

    AD_SLOTS_ENABLED.home = was;
  });

  it('never personalises, which is what the policy promises', async () => {
    const banner = jest.fn((_props: { requestOptions?: unknown }) => null);

    mockLoad.mockReturnValue({
      BannerAd: banner,
      BannerAdSize: { ANCHORED_ADAPTIVE_BANNER: 'anchored' },
    } as unknown as ReturnType<typeof loadAdsModule>);

    await render(<AdSlot slot="emptyCart" />);

    expect(banner.mock.calls[0][0]).toMatchObject({
      requestOptions: { requestNonPersonalizedAdsOnly: true },
    });
  });
});
