/**
 * PropParse Lite — Post-Processing Validator
 * Cross-checks LLM output against regex extractions
 * Normalizes and validates final output
 */

export class Validator {
  /**
   * Validate and merge results from regex and LLM
   * @param {Object} regexResult - Pre-extracted data from regex engine
   * @param {Object} llmResult - Data parsed by the LLM
   * @returns {Object} - Final validated property listing
   */
  static validate(regexResult, llmResult) {
    const final_result = {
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

    // === LOCATION ===
    // LLM is better at identifying locations semantically
    final_result.location = llmResult.location || regexResult.location || '';

    // === PROPERTY TYPE ===
    // Both sources are good; prefer regex if it found a match (deterministic)
    final_result.property_type = regexResult.property_type || llmResult.property_type || '';

    // === LAND SIZE ===
    // Prefer regex (patterns are deterministic)
    final_result.land_size = Validator.normalizeNumber(
      regexResult.land_size || llmResult.land_size || ''
    );

    // === BUILDING SIZE ===
    final_result.building_size = Validator.normalizeNumber(
      regexResult.building_size || llmResult.building_size || ''
    );

    // === BEDROOMS ===
    final_result.bedrooms = Validator.normalizeNumber(
      regexResult.bedrooms || llmResult.bedrooms || ''
    );

    // === BATHROOMS ===
    final_result.bathrooms = Validator.normalizeNumber(
      regexResult.bathrooms || llmResult.bathrooms || ''
    );

    // === PRICE ===
    // Prefer regex extraction for price (handles Indonesian format reliably)
    final_result.price = regexResult.price || llmResult.price || '';

    // === CONTACT ===
    // Strongly prefer regex for phone numbers
    final_result.contact = Validator.normalizePhone(
      regexResult.contact || llmResult.contact || ''
    );

    // === NOTES ===
    // Merge both sources
    const regexNotes = regexResult.notes || '';
    const llmNotes = llmResult.notes || '';
    const allNotes = [regexNotes, llmNotes]
      .filter(n => n.length > 0)
      .join(', ');
    // Deduplicate
    const noteSet = new Set(
      allNotes.split(/[,;]/).map(n => n.trim().toLowerCase()).filter(n => n.length > 0)
    );
    final_result.notes = [...noteSet].join(', ');

    return final_result;
  }

  /**
   * Fallback validation using only regex results (when LLM is unavailable)
   * @param {Object} regexResult - Pre-extracted data from regex engine
   * @returns {Object} - Property listing from regex only
   */
  static regexOnly(regexResult) {
    return {
      location: regexResult.location || '',
      property_type: regexResult.property_type || '',
      land_size: Validator.normalizeNumber(regexResult.land_size || ''),
      building_size: Validator.normalizeNumber(regexResult.building_size || ''),
      bedrooms: Validator.normalizeNumber(regexResult.bedrooms || ''),
      bathrooms: Validator.normalizeNumber(regexResult.bathrooms || ''),
      price: regexResult.price || '',
      contact: Validator.normalizePhone(regexResult.contact || ''),
      notes: regexResult.notes || '',
    };
  }

  /**
   * Normalize a numeric string — strip non-numeric chars except dots
   */
  static normalizeNumber(str) {
    if (!str) return '';
    // Extract just the numeric part
    const cleaned = str.toString().replace(/[^\d.,]/g, '').trim();
    return cleaned || str.toString().trim();
  }

  /**
   * Normalize a phone number
   */
  static normalizePhone(str) {
    if (!str) return '';
    return str.toString().replace(/[\s\-().]/g, '').trim();
  }
}
