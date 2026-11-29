/**
 * config.js – runtime configuration. Fill before launch.
 * Empty values are treated as "not configured".
 */
export const config = {
  // Inquiry form target. Use ONE of:
  //  - formEndpoint: Formspree / Netlify Forms / own API (POST multipart/form-data), e.g. 'https://formspree.io/f/xxxxxxx'
  //  - email: used for the mailto: fallback when no endpoint is set
  formEndpoint: '',
  email: '', // e.g. 'info@example.de'

  // Phone / WhatsApp for the sticky mobile bar. International format without spaces.
  phone: '+491605573586', // from the Instagram flyer – please confirm
  whatsapp: '491605573586', // assumed same number as phone – please confirm
  whatsappText: 'Hallo, ich habe eine Anfrage zu Trockenbau.',

  instagram: 'https://www.instagram.com/demiri.trockenbau.ug/',

  // Map: link only by default (nothing is loaded automatically).
  mapUrl: '', // e.g. 'https://www.openstreetmap.org/?mlat=..&mlon=..'
  mapEmbed: '', // optional iframe src; loaded only after click AND consent

  // Quality / debug
  maxDpr: 2,
  maxDprMobile: 1.5,
};
