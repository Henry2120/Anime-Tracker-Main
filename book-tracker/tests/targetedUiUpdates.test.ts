import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const readSrc = (relPath: string) =>
  readFileSync(resolve(__dirname, '..', relPath), 'utf8');

describe('Book Tracker Targeted UI & Functionality Updates', () => {
  it('1. Removes all book spine visuals, view toggles, and invented cover fallbacks', () => {
    expect(existsSync(resolve(__dirname, '../src/utils/bookSpine.ts'))).toBe(false);

    const coverImageSrc = readSrc('src/components/CoverImage.tsx');
    expect(coverImageSrc).toContain('return null;');
    expect(coverImageSrc).not.toContain('border-l');

    const shelfViewSrc = readSrc('src/components/PhysicalBookshelfView.tsx');
    expect(shelfViewSrc).not.toContain('getDeterministicBookSpineStyle');
    expect(shelfViewSrc).not.toContain("'spines'");
    expect(shelfViewSrc).not.toContain('displayMode');

    const libraryViewSrc = readSrc('src/views/LibraryView.tsx');
    expect(libraryViewSrc).not.toContain('getDeterministicBookSpineStyle');
    expect(libraryViewSrc).not.toContain('previewSpines');
    expect(libraryViewSrc).not.toContain('aisleDisplay');

    const bedroomFurnitureSrc = readSrc('src/components/Bedroom/BedroomFurniture.tsx');
    expect(bedroomFurnitureSrc).not.toContain('BOOK_PALETTE');
    expect(bedroomFurnitureSrc).not.toContain('booksInstancedRef');

    const cssSrc = readSrc('src/midnightArchive.css');
    expect(cssSrc).not.toContain('.archive-spine-item');
  });

  it('2. Unifies Computer Scanner and Physical Desk Scanner around BookRegistrationWorkspace', () => {
    const addBookModalSrc = readSrc('src/components/AddBookModal.tsx');
    expect(addBookModalSrc).toContain('export function BookRegistrationWorkspace');
    expect(addBookModalSrc).toContain('BatchScannerWorkspace');
    expect(addBookModalSrc).toContain('useUnifiedBarcodeScanner');

    const deskScannerSrc = readSrc('src/components/Bedroom/interfaces/DedicatedScannerInterface.tsx');
    expect(deskScannerSrc).toContain('BookRegistrationWorkspace');
    expect(deskScannerSrc).toContain('initialTab="scan"');
    expect(deskScannerSrc).toContain('backLabel="Back to Room"');
    expect(deskScannerSrc).not.toContain('useUnifiedBarcodeScanner');

    const computerSrc = readSrc('src/components/ArchiveComputerModal.tsx');
    expect(computerSrc).toContain('BookRegistrationWorkspace');
    expect(computerSrc).toContain("activeTab === 'scanner'");
    expect(computerSrc).toContain('initialTab="scan"');
    expect(computerSrc).toContain('backLabel="Back to Desktop"');
  });

  it('3. Removes New Shelf creation UI while preserving existing shelf management and 4x4 room storage', () => {
    const libraryViewSrc = readSrc('src/views/LibraryView.tsx');
    expect(libraryViewSrc).not.toContain('New Shelf');
    expect(libraryViewSrc).not.toContain('showShelfInput');
    expect(libraryViewSrc).not.toContain('handleCreateShelf');
    expect(libraryViewSrc).toContain('ALL_STORAGE_LOCATIONS');
    expect(libraryViewSrc).toContain('STORAGE_LOCATION_META');
    expect(libraryViewSrc).toContain('StorageMoveControl');
  });

  it('4. Redesigns ArchiveComputerModal main screen as an 8-app Desktop Launcher without a horizontal tab bar', () => {
    const computerSrc = readSrc('src/components/ArchiveComputerModal.tsx');
    expect(computerSrc).not.toContain('aria-label="Workstation Sections"');
    expect(computerSrc).toContain('aria-label="Workstation Desktop Applications"');
    expect(computerSrc).toContain('Back to Desktop');
    for (const label of [
      'Catalog',
      'Wishlist',
      'Currently Reading',
      'Reading History',
      'Journal & Reviews',
      'Statistics',
      'Settings & Vault',
      'Barcode Scanner',
    ]) {
      expect(computerSrc).toContain(`label: '${label}'`);
    }

    const appSrc = readSrc('src/App.tsx');
    expect(appSrc).toContain("useState<ComputerTab>('desktop')");
    expect(appSrc).toContain("computerTab: tab ?? 'desktop'");

    const propPanelSrc = readSrc('src/components/Bedroom/interfaces/FocusedBedroomPropPanel.tsx');
    expect(propPanelSrc).toContain("onOpenComputer('desktop')");

    const sceneSrc = readSrc('src/components/Bedroom/BedroomHomeScene.tsx');
    expect(sceneSrc).toContain("onOpenComputer('desktop')");
  });
});
