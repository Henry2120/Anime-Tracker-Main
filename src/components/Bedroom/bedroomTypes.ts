export type BedroomFocusTarget =
  | 'overview'
  | 'monitor'
  | 'bookshelf_library'
  | 'bookshelf_season'
  | 'drawer_left_upper'
  | 'drawer_left_lower'
  | 'drawer_right_upper'
  | 'drawer_right_lower'
  | 'bed'
  | 'door';

export interface BedroomObjectMeta {
  id: Exclude<BedroomFocusTarget, 'overview'>;
  label: string;
  subtitle: string;
  hint: string;
}

export const BEDROOM_OBJECTS: Record<Exclude<BedroomFocusTarget, 'overview'>, BedroomObjectMeta> = {
  monitor: {
    id: 'monitor',
    label: 'Desk Computer',
    subtitle: 'Anime Tracker Hub',
    hint: 'Open My Season, My List & quick episode tracker',
  },
  bookshelf_library: {
    id: 'bookshelf_library',
    label: 'Left Bookshelf',
    subtitle: 'Anime Collection (6 Compartments)',
    hint: 'Browse & filter your MyAnimeList library',
  },
  bookshelf_season: {
    id: 'bookshelf_season',
    label: 'Right Bookshelf',
    subtitle: 'Seasonal Catalogue (6 Compartments)',
    hint: 'Switch Spring / Summer / Fall 2026 seasons',
  },
  drawer_left_upper: {
    id: 'drawer_left_upper',
    label: 'Left Cabinet · Upper Drawer',
    subtitle: 'Statistics & Analytics',
    hint: 'Open score curves & watch-time charts',
  },
  drawer_left_lower: {
    id: 'drawer_left_lower',
    label: 'Left Cabinet · Lower Drawer',
    subtitle: 'Release Calendar',
    hint: 'Check weekly broadcast schedules',
  },
  drawer_right_upper: {
    id: 'drawer_right_upper',
    label: 'Right Cabinet · Upper Drawer',
    subtitle: 'Season Review',
    hint: 'Open seasonal yearbook & awards podium',
  },
  drawer_right_lower: {
    id: 'drawer_right_lower',
    label: 'Right Cabinet · Lower Drawer',
    subtitle: 'AI Insights & Export',
    hint: 'Open Gemini insights or Excel (.xlsx) export',
  },
  bed: {
    id: 'bed',
    label: 'Bed',
    subtitle: 'Currently Watching',
    hint: 'Quick-update active episodes from your resting spot',
  },
  door: {
    id: 'door',
    label: 'Bedroom Door',
    subtitle: 'AniVerse Navigation',
    hint: 'Jump to any tracker section or switch worlds',
  },
};

/**
 * Physical room dimensions & layout constants (meters, Y-up).
 * Back wall is at -Z, front (camera side) is +Z, left wall is -X, right wall is +X.
 */
export const ROOM_LAYOUT = {
  width: 5.4,
  depth: 5.0,
  height: 2.85,
  halfW: 2.7,
  halfD: 2.5,

  // Back wall (z = -2.5): Window centered above Desk + Monitor
  window: {
    x: 0,
    y: 1.56,
    z: -2.47,
    width: 2.16,
    height: 1.38,
  },
  desk: {
    x: 0,
    z: -2.02,
    topWidth: 1.92,
    topDepth: 0.78,
    topThickness: 0.044,
    topY: 0.74, // top surface at 0.762
    cabinetWidth: 0.42,
    cabinetHeight: 0.718,
    cabinetDepth: 0.68,
    leftCabinetX: -0.68,
    rightCabinetX: 0.68,
  },
  monitor: {
    x: 0,
    y: 0.762,
    z: -2.16,
  },

  // Left wall (x = -2.7): Door at upper-left + 2 separate tall 6-compartment bookshelves
  door: {
    x: -2.68,
    z: -1.84,
    width: 0.86,
    height: 2.12,
  },
  bookshelfLeft: {
    x: -2.44,
    z: 0.62,
    width: 0.92, // along Z (0.28m clear physical wall gap from right bookshelf)
    depth: 0.36, // along X
    height: 1.72,
  },
  bookshelfRight: {
    x: -2.44,
    z: -0.58,
    width: 0.92, // along Z
    depth: 0.36,
    height: 1.72,
  },

  // Lower-right area: Large Bed (well framed inside overview)
  bed: {
    x: 1.48,
    z: 0.94,
    length: 2.02, // along X (headboard against right wall x ~ 2.49)
    width: 1.48, // along Z
  },
} as const;

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export const DESKTOP_CAMERA_POSES: Record<BedroomFocusTarget, CameraPose> = {
  overview: {
    position: [0.22, 3.12, 4.68],
    target: [-0.06, 0.90, -0.18],
    fov: 46,
  },
  monitor: {
    position: [0.02, 1.18, -0.92],
    target: [0, 1.03, -2.14],
    fov: 39,
  },
  bookshelf_library: {
    position: [-0.32, 1.04, 0.62],
    target: [-2.42, 0.88, 0.62],
    fov: 44,
  },
  bookshelf_season: {
    position: [-0.32, 1.04, -0.58],
    target: [-2.42, 0.88, -0.58],
    fov: 44,
  },
  drawer_left_upper: {
    position: [-0.62, 0.72, -0.78],
    target: [-0.68, 0.51, -1.70],
    fov: 38,
  },
  drawer_left_lower: {
    position: [-0.62, 0.50, -0.78],
    target: [-0.68, 0.24, -1.70],
    fov: 38,
  },
  drawer_right_upper: {
    position: [0.62, 0.72, -0.78],
    target: [0.68, 0.51, -1.70],
    fov: 38,
  },
  drawer_right_lower: {
    position: [0.62, 0.50, -0.78],
    target: [0.68, 0.24, -1.70],
    fov: 38,
  },
  bed: {
    position: [-0.28, 1.56, 1.72],
    target: [1.46, 0.52, 0.94],
    fov: 42,
  },
  door: {
    position: [-0.82, 1.28, -1.42],
    target: [-2.65, 1.06, -1.84],
    fov: 43,
  },
};

export const MOBILE_OVERVIEW_POSE: CameraPose = {
  position: [0.16, 3.44, 5.42],
  target: [-0.06, 0.88, -0.14],
  fov: 54,
};
