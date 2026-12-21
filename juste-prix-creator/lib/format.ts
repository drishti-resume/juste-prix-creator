export const inr = (n: number | null | undefined) =>
  n === null || n === undefined ? "-" : new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
export const num = (n: number | null | undefined) => (n === null || n === undefined ? "-" : new Intl.NumberFormat("en-IN").format(n));
export const NICHES = ["Education","MBA and Career","Finance","Beauty","Fashion","Food","Travel","Lifestyle","Technology","Entertainment","Comedy","Fitness","Gaming","Business","Other"];
