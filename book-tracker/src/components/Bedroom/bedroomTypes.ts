export type BedroomFocusTarget =
  | 'overview'
  | 'monitor'
  | 'bookshelf_left'
  | 'bookshelf_right'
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
    subtitle: 'Book Tracker Archive Terminal',
    hint: 'Open Library, Search, ISBN Scanner & Catalog',
  },
  bookshelf_left: {
    id: 'bookshelf_left',
    label: 'Left Wall Bookshelf',
    subtitle: 'Wall-Mounted · 6 Compartments (3×2)',
    hint: 'Inspect your Left & Middle shelf volumes or register books',
  },
  bookshelf_right: {
    id: 'bookshelf_right',
    label: 'Right Wall Bookshelf',
    subtitle: 'Wall-Mounted · 6 Compartments (3×2)',
    hint: 'Inspect your Right & Featured volumes or add new editions',
  },
  drawer_left_upper: {
    id: 'drawer_left_upper',
    label: 'Left Cabinet · Upper Drawer',
    subtitle: 'Reading Statistics',
    hint: 'Open reading progress, velocity & collection analytics',
  },
  drawer_left_lower: {
    id: 'drawer_left_lower',
    label: 'Left Cabinet · Lower Drawer',
    subtitle: 'Reading History',
    hint: 'Browse completed books & past reading cycles',
  },
  drawer_right_upper: {
    id: 'drawer_right_upper',
    label: 'Right Cabinet · Upper Drawer',
    subtitle: 'Reading Journal',
    hint: 'Open personal notes, quotes & reflections',
  },
  drawer_right_lower: {
    id: 'drawer_right_lower',
    label: 'Right Cabinet · Lower Drawer',
    subtitle: 'Want to Read Wishlist',
    hint: 'Manage upcoming books you plan to acquire or read',
  },
  bed: {
    id: 'bed',
    label: 'Bed',
    subtitle: 'Currently Reading',
    hint: 'Resume active reading sessions from your bedside',
  },
  door: {
    id: 'door',
    label: 'Bedroom Door',
    subtitle: 'Archive Actions & Sync',
    hint: 'Add books, scan ISBN, sync database, or open Settings',
  },
};

/**
 * Physical Book Tracker Bedroom dimensions & coordinates (meters, Y-up).
 * Back wall is at -Z, front (camera side) is +Z, left wall is -X, right wall is +X.
 */
export const ROOM_LAYOUT = {
  width: 5.4,
  depth: 5.0,
  height: 2.85,
  halfW: 2.7,
  halfD: 2.5,

  // Back wall (z = -2.5): Large window centered directly above Desk + Monitor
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

  // Left wall (x = -2.7): Upper-left door + TWO separate WALL-MOUNTED landscape bookshelves
  door: {
    x: -2.68,
    z: -1.84,
    width: 0.86,
    height: 2.12,
  },
  // Horizontal landscape wall bookshelves (width 1.14m > height 0.78m), mounted at y = 1.34m (bottom = 0.95m off floor)
  bookshelfLeft: {
    x: -2.54,
    y: 1.34,
    z: 0.72,
    width: 1.14, // horizontal span along Z (> height)
    height: 0.78,
    depth: 0.30, // projection from left wall along X
  },
  bookshelfRight: {
    x: -2.54,
    y: 1.34,
    z: -0.64, // 0.22m physical wall gap from left shelf, clear of door casing at -1.36
    width: 1.14, // horizontal span along Z (> height)
    height: 0.78,
    depth: 0.30,
  },

  // Lower-right area: Large Bed with FEET facing Desk (-Z) and HEADBOARD + PILLOWS furthest from Desk (+Z)
  bed: {
    x: 1.50,
    z: 1.08,
    widthX: 1.44, // sideways width along X
    lengthZ: 2.02, // length along Z: foot at z=+0.07 (toward desk), head/pillows at z=+2.09 (furthest from desk)
  },
} as const;

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export const DESKTOP_CAMERA_POSES: Record<BedroomFocusTarget, CameraPose> = {
  overview: {
    position: [0.20, 3.16, 4.74],
    target: [-0.06, 0.92, -0.14],
    fov: 46,
  },
  monitor: {
    position: [0.02, 1.18, -0.92],
    target: [0, 1.03, -2.14],
    fov: 39,
  },
  bookshelf_left: {
    position: [-0.26, 1.36, 0.72],
    target: [-2.54, 1.32, 0.72],
    fov: 40,
  },
  bookshelf_right: {
    position: [-0.26, 1.36, -0.64],
    target: [-2.54, 1.32, -0.64],
    fov: 40,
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
    position: [-0.22, 1.62, 0.42],
    target: [1.50, 0.52, 1.18],
    fov: 44,
  },
  door: {
    position: [-0.82, 1.28, -1.42],
    target: [-2.65, 1.06, -1.84],
    fov: 43,
  },
};

export const MOBILE_OVERVIEW_POSE: CameraPose = {
  position: [0.16, 3.46, 5.46],
  target: [-0.06, 0.90, -0.12],
  fov: 54,
};
