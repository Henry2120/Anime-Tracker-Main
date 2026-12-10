import React, { useMemo } from 'react';
import type { EnrichedBookRecord } from '../../../hooks/useLibraryData';
import type { CurrencyCode, Shelf, Work } from '../../../types/domain';
import { BookRegistrationWorkspace } from '../../AddBookModal';

interface DedicatedScannerInterfaceProps {
  existingBooks: EnrichedBookRecord[];
  existingWorks?: Work[];
  shelves?: Shelf[];
  defaultCurrency: CurrencyCode;
  aiCoverAssistOptIn?: boolean;
  onBackToRoom: () => void;
  onRegisteredBook: (workId: string) => void;
}

export const DedicatedScannerInterface: React.FC<DedicatedScannerInterfaceProps> = ({
  existingBooks,
  existingWorks,
  shelves = [],
  defaultCurrency,
  aiCoverAssistOptIn = false,
  onBackToRoom,
  onRegisteredBook,
}) => {
  const worksList = useMemo(
    () => existingWorks ?? existingBooks.map((b) => b.work),
    [existingWorks, existingBooks]
  );

  return (
    <BookRegistrationWorkspace
      active
      layout="embedded"
      headerTitle="Desk Book Scanner"
      backLabel="Back to Room"
      closeOnCreated={false}
      onClose={onBackToRoom}
      existingWorks={worksList}
      existingBooks={existingBooks}
      shelves={shelves}
      defaultCurrency={defaultCurrency}
      aiCoverAssistOptIn={aiCoverAssistOptIn}
      initialMode="single"
      initialTab="scan"
      onCreated={(workId) => onRegisteredBook(workId)}
      onCreatedBatch={(workIds) => {
        if (workIds[0]) {
          onRegisteredBook(workIds[0]);
        } else {
          onBackToRoom();
        }
      }}
    />
  );
};
