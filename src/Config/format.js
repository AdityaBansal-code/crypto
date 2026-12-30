export const numberWithCommas = (value) => value == null ? "N/A" : String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
