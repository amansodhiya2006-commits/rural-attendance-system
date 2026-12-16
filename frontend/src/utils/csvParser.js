/**
 * Lightweight RFC-4180 compliant CSV parser for browser File uploads.
 * Handles quoted fields, escaped quotes (""), CRLF/LF newlines, and blank trailing lines.
 */
export function parseCsvText(csvText) {
  if (!csvText || typeof csvText !== 'string') {
    return { headers: [], rows: [] };
  }

  // Strip UTF-8 BOM if present
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const rawRows = [];
  let currentRow = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const char = cleanText[i];
    const nextChar = cleanText[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentField += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentField += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (char === '\r' && nextChar === '\n') {
        currentRow.push(currentField.trim());
        if (currentRow.some((cell) => cell !== '')) {
          rawRows.push(currentRow);
        }
        currentRow = [];
        currentField = '';
        i++;
      } else if (char === '\n' || char === '\r') {
        currentRow.push(currentField.trim());
        if (currentRow.some((cell) => cell !== '')) {
          rawRows.push(currentRow);
        }
        currentRow = [];
        currentField = '';
      } else {
        currentField += char;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((cell) => cell !== '')) {
      rawRows.push(currentRow);
    }
  }

  if (rawRows.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = rawRows[0].map((h) => h.trim());
  const rows = rawRows.slice(1).map((cols, idx) => {
    const obj = { _rowNumber: idx + 2 };
    headers.forEach((header, colIdx) => {
      obj[header] = (cols[colIdx] ?? '').trim();
    });
    return obj;
  });

  return { headers, rows };
}

/**
 * Helper to look up a field on a parsed CSV row using case-insensitive aliases.
 */
export function getCsvField(row, aliases = []) {
  if (!row) return '';
  const keys = Object.keys(row);
  for (const alias of aliases) {
    const normalizedAlias = alias.toLowerCase().replace(/[^a-z0-9]/g, '');
    const matchKey = keys.find(
      (k) => k.toLowerCase().replace(/[^a-z0-9]/g, '') === normalizedAlias
    );
    if (matchKey !== undefined && row[matchKey] !== undefined && row[matchKey] !== '') {
      return String(row[matchKey]).trim();
    }
  }
  return '';
}
