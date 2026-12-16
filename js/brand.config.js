/*
 * Brand settings. Everything a client would want to change lives here:
 * name, colours, prize text, links. Add a new entry to make a new skin,
 * then open the game with ?brand=<id> (for example ?brand=citrus).
 *
 * Both brands below are made up for the demo.
 */
window.RR_BRANDS = {
  northpoint: {
    id: 'northpoint',
    clubName: 'Northpoint Padel Club',
    shortName: 'NORTHPOINT',
    gameTitle: 'Rally Rush',
    tagline: 'Keep the rally alive. Use the glass.',
    prizeText: 'Top 3 scores each week win a free 1-hour court booking.',
    ctaText: 'Book a court',
    ctaUrl: 'https://example.com/book',
    privacyUrl: 'https://example.com/privacy',
    marketingConsentText: 'Email me news and offers from Northpoint Padel Club. I can unsubscribe at any time.',
    colors: {
      page: '#071923',
      court: '#1d6f8c',
      courtAlt: '#1a6580',
      lines: '#eaf6fb',
      glass: 'rgba(190, 232, 250, 0.30)',
      glassEdge: 'rgba(225, 245, 255, 0.85)',
      mesh: 'rgba(230, 245, 255, 0.18)',
      accent: '#ffc83d',
      player: '#ff6b3d',
      opponent: '#eaf6fb',
      ball: '#dcff5c',
      text: '#ffffff',
      panel: 'rgba(7, 25, 35, 0.92)'
    }
  },

  citrus: {
    id: 'citrus',
    clubName: 'Citrus Spark Drinks',
    shortName: 'CITRUS SPARK',
    gameTitle: 'Spark Rally',
    tagline: 'Return every ball. Chase the high score.',
    prizeText: 'Weekly top scorer wins a case of Citrus Spark.',
    ctaText: 'Shop the range',
    ctaUrl: 'https://example.com/shop',
    privacyUrl: 'https://example.com/privacy',
    marketingConsentText: 'Send me offers from Citrus Spark. I can unsubscribe at any time.',
    colors: {
      page: '#2a0f2e',
      court: '#e0582b',
      courtAlt: '#d24f24',
      lines: '#fff4d6',
      glass: 'rgba(255, 236, 200, 0.28)',
      glassEdge: 'rgba(255, 246, 225, 0.9)',
      mesh: 'rgba(255, 240, 210, 0.2)',
      accent: '#3ee0a5',
      player: '#2a0f2e',
      opponent: '#fff4d6',
      ball: '#fff35c',
      text: '#ffffff',
      panel: 'rgba(42, 15, 46, 0.93)'
    }
  }
};

window.RR_DEFAULT_BRAND = 'northpoint';

window.rrGetBrand = function () {
  var id = new URLSearchParams(location.search).get('brand');
  return window.RR_BRANDS[id] || window.RR_BRANDS[window.RR_DEFAULT_BRAND];
};
