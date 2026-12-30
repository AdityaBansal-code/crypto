import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import useCryptoStore from "../Store/CryptoStore";
import CoinInfo from "../Components/CoinInfo";
import { makeStyles } from "tss-react/mui";
import { LinearProgress, Typography, Button } from "@mui/material";
import { fetchSingleCoin } from "../Config/api";
import { numberWithCommas } from "../Config/format";

const useStyles = makeStyles()((theme) => ({
  container: {
    display: "flex",
    [theme.breakpoints.down("md")]: {
      flexDirection: "column",
      alignItems: "center",
    },
  },
  sidebar: {
    width: "30%",
    [theme.breakpoints.down("md")]: {
      width: "100%",
    },
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    marginTop: 25,
    borderRight: "2px solid grey",
    paddingBottom: 20,
  },
  heading: {
    fontWeight: 600,
    fontFamily: "Montserrat",
    fontSize: "2rem",
    marginBottom: 16,
  },
  description: {
    width: "100%",
    fontFamily: "Montserrat",
    padding: "20px 30px",
    textAlign: "justify",
    fontSize: "1rem",
    lineHeight: 1.4,
    marginBottom: 12,
  },
  marketData: {
    width: "100%",
    padding: "0 20px",
    display: "flex",
    flexDirection: "column",
    gap: 8,
  },
  dataRow: {
    display: "flex",
    justifyContent: "space-between",
    fontFamily: "Montserrat",
    fontSize: "1.25rem",
    fontWeight: 500,
    color: "gold",
  },
  label: {
    fontFamily: "Montserrat",
    fontWeight: 700,
  },
  value: {
    fontWeight: 500,
    fontSize: "1.25rem",
    color: "white",
  },
}));

const CoinPage = () => {
  const { id } = useParams();
  const [coin, setCoin] = useState(null);
  const [error, setError] = useState(null);

  const { currency, symbol, user, watchlist, toggleWatchlistCoin, watchlistBusy, watchlistReady } = useCryptoStore();
  const { classes } = useStyles();
  const { setAlert } = useCryptoStore.getState();

  useEffect(() => {
    let active = true;
    setCoin(null);
    setError(null);
    fetchSingleCoin(id).then(data => {
      if (active) setCoin(data);
    }).catch(() => {
      if (active) setError("Failed to fetch coin data. Please try again later.");
    });
    return () => { active = false; };
  }, [id]);

  const isInWatchlist = watchlist.includes(id);
  const handleWatchlistToggle = async () => {
    if (await toggleWatchlistCoin(id)) {
      setAlert({ open: true, message: isInWatchlist ? "Removed from watchlist" : "Added to watchlist", type: "success" });
    }
  };

  if (error) return <div>{error}</div>;
  if (!coin) return <LinearProgress style={{ backgroundColor: "#000000" }} />;

  return (
    <div className={classes.container}>
      <div className={classes.sidebar}>
        <img
          src={coin?.image?.large}
          alt={coin?.name}
          height="160"
          width="160"
          style={{ marginBottom: 24, objectFit: "contain" }}
        />

        <Typography className={classes.heading} variant="h5">
          {coin?.name}
        </Typography>

        <Typography variant="subtitle2" className={classes.description}>
          {coin?.description?.en?.replace(/<[^>]*>/g, "").split(". ").slice(0, 2).join(". ") || "No description available."}
        </Typography>

        <div className={classes.marketData}>
          <div className={classes.dataRow}>
            <span className={classes.label}>Rank:</span>
            <span className={classes.value}>{coin?.market_cap_rank}</span>
          </div>
          <div className={classes.dataRow}>
            <span className={classes.label}>Current Price:</span>
            <span className={classes.value}>
              {symbol}{" "}
              {numberWithCommas(
                coin?.market_data?.current_price?.[currency.toLowerCase()] ?? "N/A"
              )}
            </span>
          </div>
          <div className={classes.dataRow}>
            <span className={classes.label}>Market Cap:</span>
            <span className={classes.value}>
              {symbol}{" "}
              {numberWithCommas(
                Math.round((coin?.market_data?.market_cap?.[currency.toLowerCase()] ?? 0) / 1e6)
              )}{" "}
              M
            </span>
          </div>

          {user && (
            <Button
              variant="outlined"
              onClick={handleWatchlistToggle}
              disabled={watchlistBusy || !watchlistReady}
              style={{
                width: "100%",
                height: "40px",
                backgroundColor: isInWatchlist ? "red" : "#EEBC1D",
                color: isInWatchlist ? "white" : "black",
                marginTop: 25,
                fontFamily: "Montserrat",
              }}
            >
              {isInWatchlist ? "Remove from Watchlist" : "Add to Watchlist"}
            </Button>
          )}
        </div>
      </div>

      <CoinInfo coin={coin} />
    </div>
  );
};

export default CoinPage;
