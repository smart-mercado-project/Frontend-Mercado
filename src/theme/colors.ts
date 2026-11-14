export const colors = {
  brand: {
    primary: '#2B0722',
    secondary: '#511730',
    deep: '#3D0F32',
  },
  gold: {
    champagne: '#E0D68A',
    deep: '#BA9F45',
    action: '#F8D36A',
    copper: '#CB9173',
    /** Scan line and barcode strokes on dark surfaces. */
    highlight: '#FFE885',
    /** Rim on a gold action sitting over a dark surface. */
    rim: '#FFF2A8',
  },
  surface: {
    canvas: '#FAF5E8',
    muted: '#F7F5F0',
    raised: '#FFFFFF',
    selected: '#FAF0BE',
    overlay: 'rgba(22, 4, 18, 0.62)',
    /** Dark screen background, used by capture surfaces. */
    inverse: '#24051B',
    /** Inset area on a dark screen, such as the capture viewport. */
    inverseDeep: '#140210',
    /** Translucent control resting on a dark surface. */
    inverseControl: 'rgba(255, 255, 255, 0.1)',
    /** Track behind the budget bar on the wine header. */
    budgetTrack: '#42142B',
    /** Scrim behind the capture reticle. */
    scrim: 'rgba(0, 0, 0, 0.45)',
    /** Warm neutral panel for supporting information. */
    info: '#F5E8E1',
    /** Icon chip inside an information panel. */
    infoIcon: '#E5D2C8',
    /** Icon chip on a navigation card, such as the profile's. */
    accentChip: '#EAD5DF',
  },
  text: {
    primary: '#24051B',
    secondary: '#511730',
    inverse: '#FAF5E8',
    muted: '#511730',
    /** Uppercase field label on light surfaces. */
    label: '#7D2947',
    /** Supporting copy on light surfaces. */
    subtle: 'rgba(36, 5, 27, 0.6)',
    /** Body copy on dark surfaces. */
    inverseMuted: 'rgba(250, 245, 232, 0.85)',
    /** Labels over the wine budget header. */
    inverseFaint: 'rgba(250, 245, 232, 0.6)',
    /** Supporting copy on dark surfaces. */
    inverseSubtle: 'rgba(250, 245, 232, 0.75)',
    /** Affordances that only hint, such as a row's chevron. */
    faint: 'rgba(36, 5, 27, 0.4)',
    /** Example text in an empty field: lighter than a value typed in it. */
    placeholder: 'rgba(36, 5, 27, 0.5)',
  },
  inverse: {
    card: '#3A0D2D',
    field: 'rgba(22, 4, 18, 0.42)',
    raised: 'rgba(250, 245, 232, 0.07)',
    accentSurface: 'rgba(248, 211, 106, 0.14)',
    border: 'rgba(250, 245, 232, 0.12)',
    borderAccent: 'rgba(224, 214, 138, 0.38)',
    divider: 'rgba(250, 245, 232, 0.1)',
    textMuted: 'rgba(250, 245, 232, 0.64)',
    textSubtle: 'rgba(250, 245, 232, 0.42)',
    danger: '#FF9B8F',
    /** Ring around an avatar, or a hairline around a card, on wine. */
    ring: 'rgba(255, 255, 255, 0.15)',
  },
  border: {
    default: '#EBDCD3',
    strong: '#D7C3B8',
    /** Hairline around raised cards on light surfaces. */
    subtle: 'rgba(43, 7, 34, 0.08)',
    /** Input and control outline on light surfaces. */
    field: 'rgba(43, 7, 34, 0.15)',
    /** Outline on a dark surface. */
    inverse: 'rgba(255, 255, 255, 0.1)',
    /** Gold outline marking an interactive area on a dark surface. */
    inverseAccent: 'rgba(248, 211, 106, 0.3)',
    /** Gold outline on the active capture frame. */
    captureFrame: 'rgba(248, 211, 106, 0.75)',
    /** Outline around an information panel. */
    info: '#E8D9D0',
    /** Hairline above the bottom bar. */
    navigation: '#EAE6DF',
  },
  status: {
    success: '#28704F',
    warning: '#946000',
    danger: '#B42318',
    info: '#315F8C',
    /** A destructive action's icon, such as signing out. */
    dangerStrong: '#C70036',
  },
  statusSurface: {
    success: '#E8F4EC',
    warning: '#FFF3D5',
    danger: '#FDECEB',
    info: '#EAF2F9',
    /** Chip behind a destructive action's icon. */
    dangerSoft: '#FFF1F2',
  },
} as const;
