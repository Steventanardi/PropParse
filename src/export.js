/**
 * PropParse Lite — Export Module
 * CSV and JSON export functionality
 */

export class Exporter {
  /**
   * Convert listings to CSV string
   * @param {Object[]} listings
   * @returns {string}
   */
  static toCSV(listings) {
    const headers = ['Location', 'Property Type', 'Land Size', 'Building Size', 'Bedrooms', 'Bathrooms', 'Price', 'Contact', 'Notes'];
    const rows = listings.map(l => [
      Exporter.csvEscape(l.location),
      Exporter.csvEscape(l.property_type),
      Exporter.csvEscape(l.land_size),
      Exporter.csvEscape(l.building_size),
      Exporter.csvEscape(l.bedrooms),
      Exporter.csvEscape(l.bathrooms),
      Exporter.csvEscape(l.price),
      Exporter.csvEscape(l.contact),
      Exporter.csvEscape(l.notes),
    ].join(','));

    return [headers.join(','), ...rows].join('\n');
  }

  /**
   * Convert listings to pretty-printed JSON
   * @param {Object[]} listings
   * @returns {string}
   */
  static toJSON(listings) {
    // Clean internal fields before export
    const clean = listings.map(l => ({
      location: l.location,
      property_type: l.property_type,
      land_size: l.land_size,
      building_size: l.building_size,
      bedrooms: l.bedrooms,
      bathrooms: l.bathrooms,
      price: l.price,
      contact: l.contact,
      notes: l.notes,
    }));
    return JSON.stringify(clean, null, 2);
  }

  /**
   * Trigger a file download in the browser
   * @param {string} content - File content
   * @param {string} filename - Suggested filename
   * @param {string} mimeType - MIME type
   */
  static downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  /**
   * Export as CSV file download
   */
  static exportCSV(listings) {
    const csv = Exporter.toCSV(listings);
    const timestamp = new Date().toISOString().slice(0, 10);
    Exporter.downloadFile(csv, `propparse_${timestamp}.csv`, 'text/csv');
  }

  /**
   * Export as JSON file download
   */
  static exportJSON(listings) {
    const json = Exporter.toJSON(listings);
    const timestamp = new Date().toISOString().slice(0, 10);
    Exporter.downloadFile(json, `propparse_${timestamp}.json`, 'application/json');
  }

  /**
   * Escape a value for CSV
   */
  static csvEscape(val) {
    if (!val) return '""';
    const str = val.toString();
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return `"${str}"`;
  }
}
