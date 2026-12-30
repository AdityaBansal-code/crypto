import { useEffect } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { makeStyles } from 'tss-react/mui';

import Header from "./Components/Header";
import HomePages from "./Pages/HomePages.jsx"
import CoinPage from "./Pages/CoinPage";
import Alert from "./Components/Alert";

import useCryptoStore from "./Store/CryptoStore";
import supabase from "./Config/SupabaseClient";
import { Analytics } from "@vercel/analytics/react"

const useStyles = makeStyles()(() => ({
  root: {
    backgroundColor: "#14161a",
    color: "white",
    minHeight: "100vh",
  },
}));

function App() {
  const { classes } = useStyles();
  const setUser = useCryptoStore((state) => state.setUser);
  const fetchWatchlist = useCryptoStore((state) => state.fetchWatchlist); 

  useEffect(() => {
    // INITIAL_SESSION also runs on startup; no duplicate fetch or awaited auth call inside callback.
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user || null;
      const previous = useCryptoStore.getState().user;
      setUser(user);
      if (user && previous?.id !== user.id) setTimeout(fetchWatchlist, 0);
    });

    return () => listener?.subscription?.unsubscribe();
  }, [setUser, fetchWatchlist]);

  return (
    <BrowserRouter>
      <div className={classes.root}>
        <Header />
        <Routes>
          <Route path="/" element={<HomePages />} />
          <Route path="/coins/:id" element={<CoinPage />} />
        </Routes>
      </div>
      <Alert />
      <Analytics />
    </BrowserRouter>
  );
}

export default App;
