import { create } from 'zustand';

interface AppUIState {
  selectedYear: number;
  selectedMonth: number; // 0 = janeiro ... 11 = dezembro
  hideValues: boolean;
  selectedMemberId: string | 'all';
  nextMonth: () => void;
  prevMonth: () => void;
  setMonthYear: (year: number, month: number) => void;
  resetToCurrentMonth: () => void;
  toggleHideValues: () => void;
  setSelectedMemberId: (memberId: string | 'all') => void;
}

const now = new Date();

export const useAppStore = create<AppUIState>((set) => ({
  selectedYear: now.getFullYear(),
  selectedMonth: now.getMonth(),
  hideValues: false,
  selectedMemberId: 'all',

  nextMonth: () =>
    set((state) => {
      if (state.selectedMonth === 11) {
        return { selectedMonth: 0, selectedYear: state.selectedYear + 1 };
      }
      return { selectedMonth: state.selectedMonth + 1 };
    }),

  prevMonth: () =>
    set((state) => {
      if (state.selectedMonth === 0) {
        return { selectedMonth: 11, selectedYear: state.selectedYear - 1 };
      }
      return { selectedMonth: state.selectedMonth - 1 };
    }),

  setMonthYear: (year, month) => set({ selectedYear: year, selectedMonth: month }),

  resetToCurrentMonth: () => {
    const today = new Date();
    set({ selectedYear: today.getFullYear(), selectedMonth: today.getMonth() });
  },

  toggleHideValues: () => set((state) => ({ hideValues: !state.hideValues })),

  setSelectedMemberId: (memberId) => set({ selectedMemberId: memberId }),
}));
