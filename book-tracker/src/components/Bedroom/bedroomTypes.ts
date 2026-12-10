export type BedroomFocusTarget =
  | 'overview'
  | 'monitor'
  | 'bookshelf_top_left'
  | 'bookshelf_top_right'
  | 'bookshelf_bottom_left'
  | 'bookshelf_bottom_right'
  | 'desk_scanner'
  | 'desk_books'
  | 'desk_journal'
  | 'drawer_left_upper'
  | 'drawer_left_lower'
  | 'drawer_right_upper'
  | 'drawer_right_lower'
  | 'bedside_table'
  | 'wishlist_display'
  | 'bed';

export interface BedroomObjectMeta {
  id: Exclude<BedroomFocusTarget, 'overview'>;
  label: string;
  subtitle: string;
  hint: string;
}

export const BEDROOM_OBJECTS: Record<
  Exclude<BedroomFocusTarget, 'overview'>,
  BedroomObjectMeta
> = {
  monitor: {
    id: 'monitor',
    label: 'Desk Computer',
    subtitle: 'Complete Library Workstation',
    hint: 'Open full catalog, search, lookup, statistics, history & settings',
  },
  bookshelf_top_left: {
    id: 'bookshelf_top_left',
    label: 'Top-Left Shelf',
    subtitle: 'Upper Left Wall Unit (6 Compartments)',
    hint: 'Browse and organize books on the Top-Left Shelf',
  },
  bookshelf_top_right: {
    id: 'bookshelf_top_right',
    label: 'Top-Right Shelf',
    subtitle: 'Upper Right Wall Unit (6 Compartments)',
    hint: 'Browse and organize books on the Top-Right Shelf',
  },
  bookshelf_bottom_left: {
    id: 'bookshelf_bottom_left',
    label: 'Bottom-Left Shelf',
    subtitle: 'Lower Left Wall Unit (6 Compartments)',
    hint: 'Browse and organize books on the Bottom-Left Shelf',
  },
  bookshelf_bottom_right: {
    id: 'bookshelf_bottom_right',
    label: 'Bottom-Right Shelf',
    subtitle: 'Lower Right Wall Unit (6 Compartments)',
    hint: 'Browse and organize books on the Bottom-Right Shelf',
  },
  desk_scanner: {
    id: 'desk_scanner',
    label: 'Desk Book Scanner',
    subtitle: 'Barcode & ISBN Registration',
    hint: 'Scan a barcode, upload a photo, or enter ISBN to catalog a book',
  },
  desk_books: {
    id: 'desk_books',
    label: 'Stacked Desk Volumes',
    subtitle: 'Recent & Unassigned Books',
    hint: 'Inspect newly added or unassigned volumes waiting to be shelved',
  },
  desk_journal: {
    id: 'desk_journal',
    label: 'Open Reading Journal',
    subtitle: 'Journal & Reviews',
    hint: 'Read and record notes, quotes, and reviews',
  },
  drawer_left_upper: {
    id: 'drawer_left_upper',
    label: 'Upper-Left Drawer',
    subtitle: 'Cabinet Book Storage',
    hint: 'Open stored books inside the Upper-Left Desk Drawer',
  },
  drawer_left_lower: {
    id: 'drawer_left_lower',
    label: 'Lower-Left Drawer',
    subtitle: 'Cabinet Book Storage',
    hint: 'Open stored books inside the Lower-Left Desk Drawer',
  },
  drawer_right_upper: {
    id: 'drawer_right_upper',
    label: 'Upper-Right Drawer',
    subtitle: 'Cabinet Book Storage',
    hint: 'Open stored books inside the Upper-Right Desk Drawer',
  },
  drawer_right_lower: {
    id: 'drawer_right_lower',
    label: 'Lower-Right Drawer',
    subtitle: 'Cabinet Book Storage',
    hint: 'Open stored books inside the Lower-Right Desk Drawer',
  },
  bedside_table: {
    id: 'bedside_table',
    label: 'Bedside Nightstand',
    subtitle: 'Active Reading',
    hint: 'Continue your current bedside read',
  },
  wishlist_display: {
    id: 'wishlist_display',
    label: 'Wish Display Ledge',
    subtitle: 'Pinned Wishlist',
    hint: 'Preview upcoming titles on your wishlist ledge',
  },
  bed: {
    id: 'bed',
    label: 'Reading Bed',
    subtitle: 'Currently Reading',
    hint: 'Resume active reading sessions from your bedside',
  },
};

/**
 * Physical Book Tracker Room dimensions & coordinates (meters, Y-up).
 * Back wall is -Z, camera/front is +Z, left wall is -X, right wall is +X.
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
    topY: 0.74, // top surface at y = 0.762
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
  deskScanner: {
    x: 0.45,
    y: 0.762,
    z: -1.78,
  },
  deskBooks: {
    x: 0.74,
    y: 0.762,
    z: -2.02,
  },
  deskJournal: {
    x: -0.54,
    y: 0.762,
    z: -1.84,
  },

  // Left wall (x = -2.7): Decorative shoji-glass door + 4 Independent Wall Bookshelves
  door: {
    x: -2.68,
    z: -1.84,
    width: 0.86,
    height: 2.12,
  },
  // Left-wall 2x2 bookshelf grid (upper/lower separated by 0.12m wall gap, floor clearance 0.60m):
  // Left column (z = +0.58): Top-Left (upperY) & Bottom-Left (lowerY)
  // Right column (z = -0.56): Top-Right (upperY) & Bottom-Right (lowerY)
  bookshelfLeftColumn: {
    x: -2.54,
    upperY: 1.80,
    lowerY: 0.96,
    tierHeight: 0.72,
    tierGap: 0.12,
    z: 0.58,
    width: 1.14,
    depth: 0.30,
  },
  bookshelfRightColumn: {
    x: -2.54,
    upperY: 1.80,
    lowerY: 0.96,
    tierHeight: 0.72,
    tierGap: 0.12,
    z: -0.56,
    width: 1.14,
    depth: 0.30,
  },

  // Back-Right Wall (z = -2.44): Framed Wishlist Display Ledge
  wishlistDisplay: {
    x: 1.78,
    y: 1.46,
    z: -2.44,
    width: 0.74,
    height: 0.36,
    depth: 0.14,
  },

  // Lower-right area: Bed + Bedside Nightstand
  bed: {
    x: 1.56,
    z: 1.08,
    widthX: 1.44,
    lengthZ: 2.02,
  },
  bedsideTable: {
    x: 0.50,
    y: 0,
    z: 1.68,
    width: 0.44,
    height: 0.48,
    depth: 0.42,
  },
} as const;

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export const DESKTOP_CAMERA_POSES: Record<BedroomFocusTarget, CameraPose> = {
  overview: {
    position: [0.18, 3.12, 4.72],
    target: [-0.04, 0.98, -0.16],
    fov: 46,
  },
  monitor: {
    position: [0.02, 1.18, -0.94],
    target: [0, 1.03, -2.14],
    fov: 39,
  },
  bookshelf_top_left: {
    position: [-0.24, 1.72, 0.58],
    target: [-2.54, 1.78, 0.58],
    fov: 41,
  },
  bookshelf_top_right: {
    position: [-0.24, 1.72, -0.56],
    target: [-2.54, 1.78, -0.56],
    fov: 41,
  },
  bookshelf_bottom_left: {
    position: [-0.24, 1.02, 0.58],
    target: [-2.54, 0.96, 0.58],
    fov: 41,
  },
  bookshelf_bottom_right: {
    position: [-0.24, 1.02, -0.56],
    target: [-2.54, 0.96, -0.56],
    fov: 41,
  },
  desk_scanner: {
    position: [0.34, 1.24, -1.04],
    target: [0.45, 0.84, -1.78],
    fov: 36,
  },
  desk_books: {
    position: [0.68, 1.24, -1.04],
    target: [0.74, 0.86, -2.02],
    fov: 36,
  },
  desk_journal: {
    position: [-0.52, 1.24, -0.92],
    target: [-0.54, 0.80, -1.84],
    fov: 36,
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
  bedside_table: {
    position: [-0.54, 1.12, 1.16],
    target: [0.54, 0.52, 1.66],
    fov: 40,
  },
  wishlist_display: {
    position: [1.56, 1.48, -1.04],
    target: [1.78, 1.46, -2.44],
    fov: 38,
  },
  bed: {
    position: [-0.22, 1.62, 0.42],
    target: [1.54, 0.52, 1.18],
    fov: 44,
  },
};

export const MOBILE_OVERVIEW_POSE: CameraPose = {
  position: [0.16, 3.44, 5.44],
  target: [-0.04, 0.94, -0.14],
  fov: 54,
};
