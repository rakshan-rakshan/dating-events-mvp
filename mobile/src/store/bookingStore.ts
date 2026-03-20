import { create } from 'zustand';
import { bookings as bookingsApi, payments as paymentsApi } from '../services/api';

interface Booking {
  id: number;
  event_id: number;
  seat_count: number;
  status: string;
  qr_code: string;
  total_amount: number;
  currency: string;
  created_at: string;
  events?: {
    id: number;
    title: string;
    event_date: string;
    door_time: string;
    price: number;
    status: string;
    image_url: string | null;
    venues: { name: string; address: string; city: string };
  };
}

interface BookingState {
  bookings: Booking[];
  currentBooking: Booking | null;
  isLoading: boolean;
  error: string | null;

  fetchMyBookings: () => Promise<void>;
  createBooking: (eventId: number, seatCount?: number) => Promise<Booking>;
  cancelBooking: (id: number) => Promise<void>;
  getPaymentIntent: (bookingId: number) => Promise<{ client_secret: string; publishable_key: string }>;
  clearError: () => void;
}

export const useBookingStore = create<BookingState>((set, get) => ({
  bookings: [],
  currentBooking: null,
  isLoading: false,
  error: null,

  fetchMyBookings: async () => {
    set({ isLoading: true, error: null });
    try {
      const response = await bookingsApi.getMyBookings();
      set({ bookings: response.data, isLoading: false });
    } catch (err: any) {
      set({ error: err.message, isLoading: false });
    }
  },

  createBooking: async (eventId, seatCount = 1) => {
    set({ isLoading: true, error: null });
    try {
      const response = await bookingsApi.create({ event_id: eventId, seat_count: seatCount });
      const booking = response.data;
      set((state) => ({
        bookings: [booking, ...state.bookings],
        currentBooking: booking,
        isLoading: false,
      }));
      return booking;
    } catch (err: any) {
      set({ error: err.message, isLoading: false });
      throw err;
    }
  },

  cancelBooking: async (id) => {
    set({ isLoading: true, error: null });
    try {
      await bookingsApi.cancel(id);
      set((state) => ({
        bookings: state.bookings.map((b) =>
          b.id === id ? { ...b, status: 'cancelled' } : b
        ),
        isLoading: false,
      }));
    } catch (err: any) {
      set({ error: err.message, isLoading: false });
      throw err;
    }
  },

  getPaymentIntent: async (bookingId) => {
    const response = await paymentsApi.createIntent(bookingId);
    return {
      client_secret: response.data.client_secret,
      publishable_key: response.data.publishable_key,
    };
  },

  clearError: () => set({ error: null }),
}));
