/**
 * PropParse Lite — Regex Pre-Processing Engine
 * Extracts deterministic fields from raw WhatsApp property messages
 * Supports English + Indonesian property listing formats
 */

export class RegexEngine {
  /**
   * Pre-process raw text and extract deterministic fields
   * @param {string} rawText - Raw WhatsApp message text
   * @returns {{ preExtracted: Object, cleanedText: string }}
   */
  static extract(rawText) {
    const text = rawText.trim();
    const result = {
      location: '',
      property_type: '',
      land_size: '',
      building_size: '',
      bedrooms: '',
      bathrooms: '',
      price: '',
      contact: '',
      notes: '',
    };

    // === CONTACT / PHONE NUMBER ===
    const phonePatterns = [
      /(?:\+62|62|0)[\s-]?8\d{1,2}[\s.-]?\d{3,4}[\s.-]?\d{3,4}[\s.-]?\d{0,4}/g,   // Indonesian mobile
      /(?:\+62|62|0)[\s-]?\d{2,3}[\s.-]?\d{3,4}[\s.-]?\d{3,4}/g,                    // Indonesian landline
      /\b\d{10,13}\b/g,                                                                // Pure digit phone numbers
    ];
    for (const pattern of phonePatterns) {
      const match = text.match(pattern);
      if (match) {
        result.contact = match[0].replace(/[\s.-]/g, '').trim();
        break;
      }
    }

    // === PRICE ===
    const pricePatterns = [
      // Indonesian formats: Rp, IDR
      /(?:Rp\.?\s*|IDR\s*)[\d.,]+(?:\s*(?:jt|juta|M|milyar|miliar|T|triliun))?/gi,
      // Short Indonesian: 1.5M, 2M, 500jt, 1.5 milyar
      /\b(\d+[.,]?\d*)\s*(?:M|milyar|miliar|Miliar|Milyar)\b/gi,
      /\b(\d+[.,]?\d*)\s*(?:jt|juta|Juta|JT)\b/gi,
      // "Harga" prefix patterns
      /(?:harga|price|asking)\s*[:\s]*(?:Rp\.?\s*)?[\d.,]+(?:\s*(?:jt|juta|M|milyar|miliar|nego))?/gi,
      // Generic number with currency indicators
      /\b\d{1,3}(?:[.,]\d{3})+(?:\s*(?:nego|net|cash))?\b/g,
    ];
    for (const pattern of pricePatterns) {
      const match = text.match(pattern);
      if (match) {
        result.price = match[0].trim();
        break;
      }
    }

    // === LAND SIZE (LT) ===
    const ltPatterns = [
      /(?:LT|luas\s*tanah|land\s*(?:area|size))\s*[:/=]?\s*(\d+(?:[.,]\d+)?)\s*(?:m[²2]?|sqm)?/gi,
      /(?:LT\s*\/?\s*LB)\s*[:/=]?\s*(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)/gi,  // LT/LB combined
    ];
    for (const pattern of ltPatterns) {
      const match = pattern.exec(text);
      if (match) {
        result.land_size = match[1] || '';
        if (match[2]) result.building_size = match[2];
        break;
      }
    }

    // === BUILDING SIZE (LB) ===
    if (!result.building_size) {
      const lbPatterns = [
        /(?:LB|luas\s*bangunan|building\s*(?:area|size))\s*[:/=]?\s*(\d+(?:[.,]\d+)?)\s*(?:m[²2]?|sqm)?/gi,
      ];
      for (const pattern of lbPatterns) {
        const match = pattern.exec(text);
        if (match) {
          result.building_size = match[1] || '';
          break;
        }
      }
    }

    // === BEDROOMS ===
    const bedroomPatterns = [
      /(\d+)(?:\s*\+\s*\d+)?\s*(?:KT|kamar\s*tidur|BR|bed(?:room)?s?)\b/gi,
      /(?:KT|kamar\s*tidur|BR|bed(?:room)?s?)\s*[:/=]?\s*(\d+)/gi,
    ];
    for (const pattern of bedroomPatterns) {
      const match = pattern.exec(text);
      if (match) {
        result.bedrooms = match[1] || match[2] || '';
        break;
      }
    }

    // === BATHROOMS ===
    const bathroomPatterns = [
      /(\d+)(?:\s*\+\s*\d+)?\s*(?:KM|kamar\s*mandi|bath(?:room)?s?)\b/gi,
      /(?:KM|kamar\s*mandi|bath(?:room)?s?)\s*[:/=]?\s*(\d+)/gi,
    ];
    for (const pattern of bathroomPatterns) {
      const match = pattern.exec(text);
      if (match) {
        result.bathrooms = match[1] || match[2] || '';
        break;
      }
    }

    // === PROPERTY TYPE ===
    const typeMap = {
      rumah: 'House', house: 'House', home: 'House',
      apartemen: 'Apartment', apartment: 'Apartment', apt: 'Apartment',
      ruko: 'Shophouse', shophouse: 'Shophouse',
      tanah: 'Land', land: 'Land', kavling: 'Land',
      gudang: 'Warehouse', warehouse: 'Warehouse',
      kantor: 'Office', office: 'Office',
      villa: 'Villa',
      kos: 'Boarding House', 'kost': 'Boarding House',
      townhouse: 'Townhouse',
    };
    const typeRegex = new RegExp(`\\b(${Object.keys(typeMap).join('|')})\\b`, 'gi');
    const typeMatch = text.match(typeRegex);
    if (typeMatch) {
      result.property_type = typeMap[typeMatch[0].toLowerCase()] || typeMatch[0];
    }

    // === NOTES ===
    const noteKeywords = [
      /\b(nego|negotiable)\b/gi,
      /\b(furnished|unfurnished|semi[\s-]?furnished)\b/gi,
      /\b(SHM|SHGB|HGB|AJB|Girik)\b/gi,   // Indonesian certificate types
      /\b(hoek|hook|corner)\b/gi,
      /\b(hadap\s*\w+|facing\s*\w+)\b/gi,
      /\b(cash|KPR|cicilan|installment)\b/gi,
      /\b(BU|butuh\s*uang)\b/gi,
    ];
    const noteMatches = [];
    for (const pattern of noteKeywords) {
      const matches = text.match(pattern);
      if (matches) noteMatches.push(...matches);
    }
    if (noteMatches.length > 0) {
      result.notes = [...new Set(noteMatches)].join(', ');
    }

    return {
      preExtracted: result,
      cleanedText: text,
    };
  }
}
