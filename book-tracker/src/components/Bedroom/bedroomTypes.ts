export type BedroomFocusTarget =
  | 'overview'
  | 'monitor'
  | 'bookshelf_left'
  | 'bookshelf_middle'
  | 'bookshelf_right'
  | 'desk_books'
  | 'desk_journal'
  | 'drawer_left_upper'
  | 'drawer_left_lower'
  | 'drawer_right_upper'
  | 'drawer_right_lower'
  | 'bedside_table'
  | 'wishlist_display'
  | 'bed'
  | 'door';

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
    subtitle: 'Library Workstation',
    hint: 'Open catalog, search, ISBN scanner & library tabs',
  },
  bookshelf_left: {
    id: 'bookshelf_left',
    label: 'Left Wall · Left Section',
    subtitle: '2-Tier Wall Bookshelf (12 Compartments)',
    hint: 'Browse volumes shelved on the Left Wall Left Section',
  },
  bookshelf_right: {
    id: 'bookshelf_right',
    label: 'Left Wall · Right Section',
    subtitle: '2-Tier Wall Bookshelf (12 Compartments)',
    hint: 'Browse volumes shelved on the Left Wall Right Section',
  },
  bookshelf_middle: {
    id: 'bookshelf_middle',
    label: 'East Wall · Middle Shelf',
    subtitle: 'Wall-Mounted Alcove Shelf (6 Compartments)',
    hint: 'Browse volumes shelved on the Middle Shelf',
  },
  desk_books: {
    id: 'desk_books',
    label: 'Stacked Desk Volumes',
    subtitle: 'Recent & Uncataloged Books',
    hint: 'Inspect newly acquired or uncataloged books on your desk',
  },
  desk_journal: {
    id: 'desk_journal',
    label: 'Open Reading Journal',
    subtitle: 'Journal & Reviews',
    hint: 'Open reading notes, quotes & reflections',
  },
  drawer_left_upper: {
    id: 'drawer_left_upper',
    label: 'Left Cabinet · Upper Drawer',
    subtitle: 'Reading Statistics',
    hint: 'View reading pace, page totals & collection insights',
  },
  drawer_left_lower: {
    id: 'drawer_left_lower',
    label: 'Left Cabinet · Lower Drawer',
    subtitle: 'Reading History',
    hint: 'Browse finished books & completed cycles',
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
    hint: 'Manage upcoming titles you plan to read or acquire',
  },
  bedside_table: {
    id: 'bedside_table',
    label: 'Bedside Nightstand',
    subtitle: 'Active Reading & History',
    hint: 'Continue your current bedside read or review finished cycles',
  },
  wishlist_display: {
    id: 'wishlist_display',
    label: 'Wish Display Ledge',
    subtitle: 'Wishlist & Book Lookup',
    hint: 'Preview pinned wishlist books & discover upcoming reads',
  },
  bed: {
    id: 'bed',
    label: 'Reading Bed',
    subtitle: 'Currently Reading',
    hint: 'Resume active reading sessions from your bedside',
  },
  door: {
    id: 'door',
    label: 'Shoji Sliding Door',
    subtitle: 'Quick Actions & Sync',
    hint: 'Add books, scan ISBN, sync database, or open settings',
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
  deskBooks: {
    x: 0.68,
    y: 0.762,
    z: -1.94,
  },
  deskJournal: {
    x: -0.54,
    y: 0.762,
    z: -1.84,
  },

  // Left wall (x = -2.7): Shoji-glass bedroom door + Connected Two-Tier Wall-Mounted Bookshelves
  door: {
    x: -2.68,
    z: -1.84,
    width: 0.86,
    height: 2.12,
  },
  // Connected horizontal wall bookshelf sections:
  // Upper tier center y = 1.80m (1.44..2.16), Lower tier center y = 0.96m (0.60..1.32)
  // Visible vertical wall gap between tiers = 0.12m (1.32..1.44), floor clearance = 0.60m
  // Left (z=+0.58) & Right (z=-0.56) butt-join cleanly at z=+0.01 while remaining independently selectable
  bookshelfLeft: {
    x: -2.54,
    upperY: 1.80,
    lowerY: 0.96,
    tierHeight: 0.72,
    tierGap: 0.12,
    z: 0.58,
    width: 1.14,
    depth: 0.30,
  },
  bookshelfRight: {
    x: -2.54,
    upperY: 1.80,
    lowerY: 0.96,
    tierHeight: 0.72,
    tierGap: 0.12,
    z: -0.56,
    width: 1.14,
    depth: 0.30,
  },

  // East Reading Wall (x = +2.7): Wall-mounted Middle Bookshelf clear of the bed
  bookshelfMiddle: {
    x: 2.54,
    y: 1.48,
    z: -1.18,
    width: 1.04,
    height: 0.76,
    depth: 0.28,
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
  bookshelf_left: {
    position: [-0.14, 1.38, 0.58],
    target: [-2.54, 1.36, 0.58],
    fov: 46,
  },
  bookshelf_right: {
    position: [-0.14, 1.38, -0.56],
    target: [-2.54, 1.36, -0.56],
    fov: 46,
  },
  bookshelf_middle: {
    position: [0.22, 1.46, -1.18],
    target: [2.54, 1.46, -1.18],
    fov: 42,
  },
  desk_books: {
    position: [0.64, 1.24, -0.96],
    target: [0.68, 0.86, -1.94],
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
  door: {
    position: [-0.82, 1.28, -1.42],
    target: [-2.65, 1.06, -1.84],
    fov: 43,
  },
};

export const MOBILE_OVERVIEW_POSE: CameraPose = {
  position: [0.16, 3.44, 5.44],
  target: [-0.04, 0.94, -0.14],
  fov: 54,
};
