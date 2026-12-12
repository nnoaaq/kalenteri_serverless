export type WorkDay = {
  day?: string; // PÄIVÄMÄÄRÄ
  summary?: string; // TL:DR (AJETUT LINJAT)
  description?: string; // "PÄIVÄOHJELMA"
  identifier?: string; // VUOROTUNNISTE
  details?: {
    start?: number; // VUORON ALKU UNIX-AIKALEIMANA
    end?: number; // VUORON LOPPU UNIX-AIKALEIMANA
    lunchBreak?: {
      start?: number; // RUOKATAUON ALKU UNIX-AIKALEIMANA
      end?: number; // RUOKATAUON LOPPU UNIX-AIKALEIMANA
    };
  };
};
