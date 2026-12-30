// One market request serves both the table and the banner. All timings are per browser tab.
export const MARKET_POLL_MS = 60_000;
const QUOTE_SWITCH_GAP_MS = 10_000;
const RATE_LIMIT_BACKOFF_MS = 120_000;
const MAX_BACKOFF_MS = 600_000;

function retryAfterMs(error, now) {
  const header = error?.response?.headers?.get?.("retry-after") ??
    error?.response?.headers?.["retry-after"];
  if (header == null) return 0;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(header);
  return Number.isFinite(date) ? Math.max(0, date - now) : 0;
}

function movements(previous, current) {
  const prices = new Map(previous.map(coin => [coin.id, coin.current_price]));
  return Object.fromEntries(current.flatMap(coin => {
    const before = prices.get(coin.id);
    const after = coin.current_price;
    if (!Number.isFinite(before) || !Number.isFinite(after) || before === after) return [];
    return [[coin.id, after > before ? "up" : "down"]];
  }));
}

// Inject the clock and scheduler so rate limiting and races can be tested without API traffic.
export function createMarketFeed({
  request,
  onState,
  now = Date.now,
  schedule = setTimeout,
  cancel = clearTimeout,
}) {
  const cache = new Map();
  let view = { currency: "INR", active: false, hidden: false, online: true };
  let timer = null;
  let inFlight = null;
  let lastStarted = -Infinity;
  let blockedUntil = 0;
  let rateLimitCount = 0;

  function publish(status) {
    const entry = cache.get(view.currency);
    onState({
      coins: entry?.coins ?? [],
      loading: status === "loading",
      marketStatus: status,
      marketUpdatedAt: entry?.receivedAt ?? null,
      marketError: Boolean(entry?.error),
      marketChanges: entry?.changes ?? {},
    });
  }

  function reconcile() {
    if (timer !== null) cancel(timer);
    timer = null;
    if (!view.active) return;
    if (!view.online) return publish("offline");
    if (view.hidden) return publish("paused");

    const entry = cache.get(view.currency);
    const time = now();
    const due = Math.max(entry?.nextDue ?? 0, lastStarted + QUOTE_SWITCH_GAP_MS, blockedUntil);
    if (inFlight) {
      return publish(inFlight.currency === view.currency ? "loading" : "waiting");
    }
    if (time < due) {
      publish(blockedUntil > time ? "limited" : entry?.error ? "error" : entry?.receivedAt != null ? "ready" : "waiting");
      timer = schedule(reconcile, due - time);
      return;
    }

    const currency = view.currency;
    inFlight = { currency };
    lastStarted = time;
    publish("loading");

    (async () => {
      try {
        const data = await request(currency);
        if (!Array.isArray(data) || data.length === 0) throw new Error("Market snapshot unavailable");
        const receivedAt = now();
        cache.set(currency, {
          coins: data,
          receivedAt,
          nextDue: receivedAt + MARKET_POLL_MS,
          changes: movements(cache.get(currency)?.coins ?? [], data),
          error: false,
        });
        rateLimitCount = 0;
      } catch (error) {
        const failedAt = now();
        if (error?.response?.status === 429) {
          rateLimitCount += 1;
          const fallback = Math.min(MAX_BACKOFF_MS, RATE_LIMIT_BACKOFF_MS * 2 ** (rateLimitCount - 1));
          blockedUntil = Math.max(blockedUntil, failedAt + Math.max(fallback, retryAfterMs(error, failedAt)));
        }
        cache.set(currency, {
          ...cache.get(currency),
          nextDue: failedAt + MARKET_POLL_MS,
          changes: {},
          error: true,
        });
      } finally {
        inFlight = null;
        // Reconcile against the *current* view, not the currency that completed.
        reconcile();
      }
    })();
  }

  return {
    setView(nextView) {
      view = { ...view, ...nextView };
      reconcile();
    },
  };
}
