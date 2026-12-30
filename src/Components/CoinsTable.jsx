import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Container,
  Typography,
  TextField,
  TableContainer,
  Paper,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  LinearProgress,
  Pagination,
  Box,
} from "@mui/material";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { makeStyles } from "tss-react/mui";
import useCryptoStore from "../Store/CryptoStore";
import { numberWithCommas } from "../Config/format";

const useStyles = makeStyles()(() => ({
  row: {
    backgroundColor: "#16171a",
    cursor: "pointer",
    "&:hover": {
      backgroundColor: "#131111",
    },
    fontFamily: "Montserrat",
  },
  pagination: {
    "& .MuiPaginationItem-root": {
      color: "gold",
    },
  },
}));

const CoinsTable = () => {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const { symbol, coins, loading, marketStatus, marketUpdatedAt, marketChanges } = useCryptoStore();
  const navigate = useNavigate();
  const { classes } = useStyles();

  const darkTheme = createTheme({
    palette: {
      mode: "dark",
      primary: {
        main: "#fff",
      },
    },
  });

  const handleSearch = () => {
    return coins.filter(
      (coin) =>
        coin.name.toLowerCase().includes(search.toLowerCase()) ||
        coin.symbol.toLowerCase().includes(search.toLowerCase())
    );
  };

  const filteredCoins = handleSearch();
  const pageCount = Math.max(1, Math.ceil(filteredCoins.length / 10));
  const visiblePage = Math.min(page, pageCount);
  const paginatedCoins = filteredCoins.slice((visiblePage - 1) * 10, visiblePage * 10);

  const statusText = {
    loading: "Refreshing market data",
    ready: "Snapshot refreshed every minute",
    waiting: "Waiting for market data",
    paused: "Updates paused while this tab is hidden",
    offline: "Offline. Updates paused",
    limited: "Rate limited. Retrying when available",
    error: "Market refresh failed. Retrying shortly",
  }[marketStatus] ?? "Waiting for market data";
  const noSnapshot = marketUpdatedAt === null;
  return (
    <ThemeProvider theme={darkTheme}>
      <Container style={{ textAlign: "center" }}>
        <Typography
          variant="h4"
          style={{ margin: 20, fontFamily: "Montserrat" }}
        >
          Crypto Currencies Prices by Market Cap
        </Typography>

        <Box sx={{ mb: 2, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 1.25, alignItems: "center" }}>
          <Typography role="status" variant="caption" sx={{ color: "#b7bdc5" }}>
            {statusText}
            {marketUpdatedAt !== null && (
              <> · Last checked {new Date(marketUpdatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</>
            )}
            {!noSnapshot && ["offline", "paused", "limited", "error"].includes(marketStatus) && " · Showing last snapshot"}
          </Typography>
          <Typography variant="caption" sx={{ color: "#a9a9a9" }}>
            CoinGecko · 60-second polling, not tick-by-tick
          </Typography>
        </Box>
        <TextField
          label="Search For a Crypto Currency.."
          variant="outlined"
          style={{ marginBottom: 20, width: "100%" }}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />

        <Box sx={{ overflowX: "auto" }}>
          <TableContainer component={Paper}>
            {loading && <LinearProgress aria-label="Refreshing market data" style={{ backgroundColor: "gold" }} />}
            {noSnapshot ? (
              !loading && <Typography role="alert" sx={{ p: 3 }}>
                {marketStatus === "offline" ? "You are offline." : marketStatus === "limited" || marketStatus === "error" ? "Market data unavailable. Please try again later." : "Waiting for market data."}
              </Typography>
            ) : (              <Table aria-label="simple table">
                <TableHead style={{ backgroundColor: "#EEBC1D" }}>
                  <TableRow>
                    {["Coin", "Price", "24h Change", "Market Cap"].map((head) => (
                      <TableCell
                        key={head}
                        align={head === "Coin" ? "left" : "right"}
                        style={{
                          color: "black",
                          fontWeight: "700",
                          fontFamily: "Montserrat",
                          minWidth: 120,
                        }}
                      >
                        {head}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>

                <TableBody>
                  {paginatedCoins.map((row) => {
                    const profit = row.price_change_percentage_24h > 0;
                    return (
                      <TableRow
                        key={row.id}
                        className={classes.row}
                        onClick={() => navigate(`/coins/${row.id}`)}
                      >
                        <TableCell
                          component="th"
                          scope="row"
                          style={{
                            display: "flex",
                            gap: 15,
                            alignItems: "center",
                          }}
                        >
                          <img
                            src={row.image}
                            alt={row.name}
                            height="40"
                            width="40"
                            style={{
                              objectFit: "contain",
                              marginBottom: 6,
                            }}
                          />
                          <div style={{ display: "flex", flexDirection: "column" }}>
                            <span
                              style={{
                                textTransform: "uppercase",
                                fontSize: 18,
                                fontWeight: 600,
                              }}
                            >
                              {row.symbol}
                            </span>
                            <span style={{ color: "darkgrey", fontSize: 14 }}>
                              {row.name}
                            </span>
                          </div>
                        </TableCell>

                        <TableCell align="right">
                          {symbol} {numberWithCommas(row.current_price?.toFixed(2))}
                          {marketChanges[row.id] && (
                            <Box component="span" title={marketChanges[row.id] === "up" ? "Price increased since last snapshot" : "Price decreased since last snapshot"}
                              sx={{ ml: 0.75, fontSize: "0.75rem", color: marketChanges[row.id] === "up" ? "#5dd6a0" : "#ff9a95" }}>
                              {marketChanges[row.id] === "up" ? "↑" : "↓"}
                            </Box>
                          )}
                        </TableCell>

                        <TableCell
                          align="right"
                          style={{
                            color: profit ? "rgb(14, 203, 129)" : "red",
                            fontWeight: 500,
                          }}
                        >
                          {profit && "+"}
                          {row.price_change_percentage_24h?.toFixed(2) ?? "N/A"}%
                        </TableCell>

                        <TableCell align="right">
                          {symbol}{" "}
                          {numberWithCommas(row.market_cap == null ? null : Math.round(row.market_cap / 1e6))}M
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </TableContainer>
        </Box>

        <Pagination
          count={pageCount}
          page={visiblePage}
          onChange={(_, value) => {
            setPage(value);
            window.scrollTo({ top: 450, behavior: "smooth" });
          }}
          classes={{ ul: classes.pagination }}
          style={{
            padding: 20,
            width: "100%",
            display: "flex",
            justifyContent: "center",
            flexWrap: "wrap",
          }}
        />
      </Container>
    </ThemeProvider>
  );
};

export default CoinsTable;
