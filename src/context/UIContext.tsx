import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import type { BookingInput } from '../lib/booking';

export type BookingPrefill = Partial<Pick<BookingInput, 'serviceId' | 'branchId' | 'date' | 'time' | 'people'>>;

interface Toast {
  id: number;
  message: string;
  kind: 'success' | 'error' | 'info';
}

interface UIState {
  bookingOpen: boolean;
  bookingPrefill: BookingPrefill;
  consultOpen: boolean;
  consultTopic: string;
  searchOpen: boolean;
  toasts: Toast[];
  openBooking: (prefill?: BookingPrefill) => void;
  closeBooking: () => void;
  openConsult: (topic?: string) => void;
  closeConsult: () => void;
  openSearch: () => void;
  closeSearch: () => void;
  toast: (message: string, kind?: Toast['kind']) => void;
  dismissToast: (id: number) => void;
}

const UIContext = createContext<UIState | null>(null);

export function UIProvider({ children }: { children: ReactNode }) {
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingPrefill, setBookingPrefill] = useState<BookingPrefill>({});
  const [consultOpen, setConsultOpen] = useState(false);
  const [consultTopic, setConsultTopic] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seq = useRef(0);

  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback(
    (message: string, kind: Toast['kind'] = 'success') => {
      const id = ++seq.current;
      setToasts((t) => [...t.slice(-2), { id, message, kind }]);
      window.setTimeout(() => dismissToast(id), 4500);
    },
    [dismissToast],
  );

  const openBooking = useCallback((prefill: BookingPrefill = {}) => {
    setBookingPrefill(prefill);
    setSearchOpen(false);
    setBookingOpen(true);
  }, []);
  const closeBooking = useCallback(() => setBookingOpen(false), []);
  const openConsult = useCallback((topic = '') => {
    setConsultTopic(topic);
    setConsultOpen(true);
  }, []);
  const closeConsult = useCallback(() => setConsultOpen(false), []);
  const openSearch = useCallback(() => setSearchOpen(true), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  const value = useMemo<UIState>(
    () => ({
      bookingOpen,
      bookingPrefill,
      consultOpen,
      consultTopic,
      searchOpen,
      toasts,
      openBooking,
      closeBooking,
      openConsult,
      closeConsult,
      openSearch,
      closeSearch,
      toast,
      dismissToast,
    }),
    [
      bookingOpen,
      bookingPrefill,
      consultOpen,
      consultTopic,
      searchOpen,
      toasts,
      openBooking,
      closeBooking,
      openConsult,
      closeConsult,
      openSearch,
      closeSearch,
      toast,
      dismissToast,
    ],
  );

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}

export function useUI(): UIState {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error('useUI must be used inside <UIProvider>');
  return ctx;
}
