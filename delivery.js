// Delivery to KNUST campus (Kumasi) is free. Everywhere else, the fee depends on the location.
export const isKnust = area => /\bknust\b|kwame\s+nkrumah\s+univ/i.test(String(area || ""));
