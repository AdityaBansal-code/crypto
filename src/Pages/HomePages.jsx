import { useEffect } from 'react';
import Banner from '../Components/Banner/Banner';
import CoinsTable from '../Components/CoinsTable';
import useCryptoStore from '../Store/CryptoStore';

const HomePages = () => {
  const currency = useCryptoStore(state => state.currency);
  const setMarketView = useCryptoStore(state => state.setMarketView);

  useEffect(() => {
    const update = () => setMarketView({
      currency,
      active: true,
      hidden: document.hidden,
      online: navigator.onLine,
    });
    update();
    document.addEventListener('visibilitychange', update);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
      setMarketView({ active: false });
    };
  }, [currency, setMarketView]);

  return <>
    <Banner />
    <CoinsTable />
  </>;
};

export default HomePages;
