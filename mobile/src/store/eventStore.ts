import { create } from 'zustand';
import { events as eventsApi } from '../services/api';

interface Event {
  id: number;
  title: string;
  description: string;
  event_date: string;
  door_time: string;
  price: number;
  currency: string;
  total_seats: number;
  available_seats: number;
  age_min: number;
  age_max: number;
  drink_included: string;
  rounds: number;
  round_duration: number;
  event_type: string;
  status: string;
  image_url: string | null;
  venues: {
    id: number;
    name: string;
    address: string;
    city: string;
    image_url: string | null;
  };
}

interface EventState {
  events: Event[];
  selectedEvent: Event | null;
  isLoading: boolean;
  error: string | null;
  hasNext: boolean;
  nextCursor: number | null;

  fetchEvents: (params?: { city?: string; reset?: boolean }) => Promise<void>;
  fetchMore: () => Promise<void>;
  fetchEventById: (id: number) => Promise<void>;
  clearSelected: () => void;
}

export const useEventStore = create<EventState>((set, get) => ({
  events: [],
  selectedEvent: null,
  isLoading: false,
  error: null,
  hasNext: false,
  nextCursor: null,

  fetchEvents: async (params) => {
    set({ isLoading: true, error: null });
    try {
      const response = await eventsApi.list({
        city: params?.city,
        limit: 15,
      });
      set({
        events: params?.reset ? response.data : response.data,
        hasNext: response.meta?.has_next || false,
        nextCursor: response.meta?.next_cursor || null,
        isLoading: false,
      });
    } catch (err: any) {
      set({ error: err.message, isLoading: false });
    }
  },

  fetchMore: async () => {
    const { nextCursor, hasNext, events } = get();
    if (!hasNext || !nextCursor) return;

    set({ isLoading: true });
    try {
      const response = await eventsApi.list({ cursor: nextCursor, limit: 15 });
      set({
        events: [...events, ...response.data],
        hasNext: response.meta?.has_next || false,
        nextCursor: response.meta?.next_cursor || null,
        isLoading: false,
      });
    } catch (err: any) {
      set({ error: err.message, isLoading: false });
    }
  },

  fetchEventById: async (id) => {
    set({ isLoading: true, error: null });
    try {
      const response = await eventsApi.getById(id);
      set({ selectedEvent: response.data, isLoading: false });
    } catch (err: any) {
      set({ error: err.message, isLoading: false });
    }
  },

  clearSelected: () => set({ selectedEvent: null }),
}));
