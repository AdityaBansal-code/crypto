import { create } from 'zustand';
import { fetchCoinList } from '../Config/api';
import supabase from '../Config/SupabaseClient';

const useCryptoStore = create((set, get) => ({
  coins: [],
  loading: false,
  marketError: false,
  watchlistBusy: false,
  watchlistReady: false,
  currency: 'INR',
  symbol: '₹',
  user: null,
  watchlist: [],
  alert: {
    open: false,
    message: '',
    type: 'success',
  },

  setUser: (user) => set((state) => state.user?.id === user?.id ? { user } : { user, watchlist: [], watchlistReady: false, watchlistBusy: false }),
  setAlert: (alert) => set({ alert }),

  setCurrency: (currency) => {
    const symbol =
      currency === 'INR' ? '₹' :
      currency === 'USD' ? '$' :
      currency === 'EUR' ? '€' :
      get().symbol;
    set({ currency, symbol });
  },

  fetchCoins: async () => {
    const { currency } = get();
    set({ loading: true, marketError: false, coins: [] });
    try {
      const data = await fetchCoinList(currency);
      if (get().currency === currency) set({ coins: data, loading: false });
    } catch (error) {
      console.error("Error fetching coins:", error);
      if (get().currency === currency) set({ loading: false, marketError: true });
    }
  },

  fetchWatchlist: async () => {
    const userId = get().user?.id;
    if (!userId) return;
    const { data, error } = await supabase.from('watchlist')
      .select('coin_ids').eq('user_id', userId).maybeSingle();
    if (get().user?.id !== userId) return;
    if (error) {
      set({ watchlistReady: false, alert: { open: true, message: 'Could not load watchlist', type: 'error' } });
      return;
    }
    set({ watchlist: data?.coin_ids || [], watchlistReady: true });
  },

  toggleWatchlistCoin: async (coinId) => {
    const { user, watchlist, watchlistBusy, watchlistReady } = get();
    if (!user || watchlistBusy || !watchlistReady) return false;
    const userId = user.id;
    set({ watchlistBusy: true });
    try {
      const updatedList = watchlist.includes(coinId)
        ? watchlist.filter((id) => id !== coinId)
        : [...watchlist, coinId];
      const { error } = await supabase.from('watchlist')
        .upsert({ user_id: userId, coin_ids: updatedList }, { onConflict: 'user_id' });
      if (error) throw error;
      if (get().user?.id !== userId) return false;
      set({ watchlist: updatedList });
      return true;
    } catch {
      if (get().user?.id === userId) set({ alert: { open: true, message: 'Could not update watchlist', type: 'error' } });
      return false;
    } finally {
      if (get().user?.id === userId) set({ watchlistBusy: false });
    }
  },
}));

export default useCryptoStore;
