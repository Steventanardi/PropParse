/**
 * PropParse Lite — LLM Client
 * Communicates with the local llama-server via OpenAI-compatible API
 * Uses JSON schema enforcement for structured output
 */

const PROPERTY_SCHEMA = {
  type: "object",
  properties: {
    location: { type: "string", description: "Property location, area, or address" },
    property_type: { type: "string", description: "Type: House, Apartment, Land, Shophouse, Villa, Warehouse, Office, etc." },
    land_size: { type: "string", description: "Land area in m², numbers only" },
    building_size: { type: "string", description: "Building area in m², numbers only" },
    bedrooms: { type: "string", description: "Number of bedrooms" },
    bathrooms: { type: "string", description: "Number of bathrooms" },
    price: { type: "string", description: "Price as stated in original text" },
    contact: { type: "string", description: "Phone number or contact info" },
    notes: { type: "string", description: "Additional notes: nego, furnished, certificate type, etc." }
  },
  required: ["location", "property_type", "land_size", "building_size", "bedrooms", "bathrooms", "price", "contact", "notes"]
};

const SYSTEM_PROMPT = `You are a property listing parser. Extract structured information from WhatsApp property messages.
The messages may be in English or Indonesian (Bahasa Indonesia).

Common Indonesian real estate terms:
- Dijual = For Sale, Disewakan = For Rent
- Rumah = House, Apartemen = Apartment, Ruko = Shophouse, Tanah = Land
- LT = Luas Tanah (Land Size), LB = Luas Bangunan (Building Size)
- KT = Kamar Tidur (Bedrooms), KM = Kamar Mandi (Bathrooms)
- M/Milyar = Billion IDR, jt/juta = Million IDR
- SHM = Sertifikat Hak Milik, SHGB = Sertifikat Hak Guna Bangunan
- BU = Butuh Uang (Urgent Sale)
- Nego = Negotiable

Rules:
1. Extract ONLY information explicitly stated in the text
2. Use empty string "" for missing fields
3. Keep price in original format (e.g., "1.5M", "500jt")
4. For property_type, use English: House, Apartment, Land, Shophouse, Villa, etc.
5. For bedrooms and bathrooms, use just the number

Here are examples:

INPUT: "Dijual rumah di BSD LT 120 / LB 90 3 KT, 2 KM Harga 1.5M nego Hub 08123456789"
OUTPUT: {"location":"BSD","property_type":"House","land_size":"120","building_size":"90","bedrooms":"3","bathrooms":"2","price":"1.5M","contact":"08123456789","notes":"nego"}

INPUT: "For sale: 2BR apartment in Sudirman, 45sqm, IDR 800jt. Contact +628567890123"
OUTPUT: {"location":"Sudirman","property_type":"Apartment","land_size":"","building_size":"45","bedrooms":"2","bathrooms":"","price":"800jt","contact":"+628567890123","notes":""}

INPUT: "Tanah kavling di Serpong 200m2 SHM harga 3M nego call 081234567890"
OUTPUT: {"location":"Serpong","property_type":"Land","land_size":"200","building_size":"","bedrooms":"","bathrooms":"","price":"3M","contact":"081234567890","notes":"SHM, nego"}`;

export class LLMClient {
  constructor(port = 8321) {
    this.baseUrl = `http://127.0.0.1:${port}`;
    this.model = "default";
  }

  /**
   * Parse a property message using the LLM
   * @param {string} text - The raw or cleaned message text
   * @param {Object} regexHints - Pre-extracted data from regex engine
   * @returns {Promise<Object>} - Parsed property listing
   */
  async parse(text, regexHints = {}) {
    let userPrompt = `Parse this property listing:\n\n${text}`;

    // Add regex hints if available
    const hints = Object.entries(regexHints)
      .filter(([_, v]) => v && v.length > 0)
      .map(([k, v]) => `${k}: ${v}`)
      .join(', ');

    if (hints) {
      userPrompt += `\n\nHints from pre-processing: ${hints}`;
    }

    try {
      const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt }
          ],
          temperature: 0.0,
          max_tokens: 512,
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "property_listing",
              strict: true,
              schema: PROPERTY_SCHEMA
            }
          }
        })
      });

      if (!response.ok) {
        throw new Error(`LLM request failed: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;

      if (!content) {
        throw new Error('Empty response from LLM');
      }

      return JSON.parse(content);
    } catch (error) {
      console.error('LLM parse error:', error);
      throw error;
    }
  }

  /**
   * Check if the LLM server is healthy
   * @returns {Promise<boolean>}
   */
  async isHealthy() {
    try {
      const response = await fetch(`${this.baseUrl}/health`, {
        method: 'GET',
        signal: AbortSignal.timeout(2000)
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}
