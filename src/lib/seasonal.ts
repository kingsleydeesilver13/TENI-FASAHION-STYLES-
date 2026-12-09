export type SeasonalMode = 'december' | 'new_year' | 'standard';

export interface SeasonalTheme {
  mode: SeasonalMode;
  announcement: string;
  badgeLabel: string;
  bannerTitle: string;
  bannerWishes: string;
  prayers?: string;
}

export function getSeasonalTheme(date: Date = new Date()): SeasonalTheme {
  const month = date.getMonth(); // 0 = Jan, 11 = Dec
  const day = date.getDate();

  if (month === 11) {
    return {
      mode: 'december',
      announcement:
        'Merry Christmas & Happy Holidays from TFS — Fresh December Drops & Nationwide Delivery',
      badgeLabel: 'December Festive Season',
      bannerTitle: 'Season’s Greetings from Teni Fashion Styles',
      bannerWishes:
        'Celebrating the 12th month with warmth, gratitude, and festive Ibadan craftsmanship tailored to keep you looking sharp all Christmas.',
    };
  }

  if (month === 0 && day >= 1 && day <= 15) {
    return {
      mode: 'new_year',
      announcement:
        'Happy New Year from Teni Fashion Styles — New Year Wishes, Prayers & Fresh Arrivals (Jan 1–15)',
      badgeLabel: 'New Year Wishes & Prayers · Jan 1–15',
      bannerTitle: 'Happy New Year from Teni Fashion Styles (TFS)',
      bannerWishes:
        'Thank you for walking with TFS! As a new year unfolds, our entire Ibadan studio sends love, gratitude, and heartfelt prayers to you and your loved ones.',
      prayers:
        'May God order every step you take into open doors and uncommon favour, crown your hard work with overflowing abundance, guard your home with sound health and peace, and keep you stepping out in grace and confidence throughout this year. Amen.',
    };
  }

  return {
    mode: 'standard',
    announcement:
      'New Jorts & Joggers Drops Out Now — Pickup in Ibadan & Nationwide Delivery',
    badgeLabel: 'TFS Signature Atelier',
    bannerTitle: 'Signature TFS Craftsmanship',
    bannerWishes: 'Look Good, Feel Confident Without Robbing a Bank.',
  };
}
