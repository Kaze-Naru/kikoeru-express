const RJ_CODE_PATTERN = /RJ(\d{6,9})(?!\d)/i;

const extractRJCode = (value) => {
  if (!value) return null;
  const match = String(value).match(RJ_CODE_PATTERN);
  return match ? match[1] : null;
};

const isValidRJCode = value => /^\d{6,9}$/.test(String(value || ''));

const formatRJCode = (id, originalRJCode = null) => {
  const numericId = parseInt(id, 10);
  if (Number.isNaN(numericId)) return '';

  if (isValidRJCode(originalRJCode)) {
    return String(numericId).padStart(String(originalRJCode).length, '0');
  }

  const width = numericId >= 1000000 ? 8 : 6;
  return String(numericId).padStart(width, '0');
};

const getRJCodeImageFolder = (id, originalRJCode = null) => {
  const numericId = parseInt(id, 10);
  if (Number.isNaN(numericId)) return '';

  const imageFolderId = (numericId % 1000 === 0)
    ? numericId
    : Math.floor(numericId / 1000) * 1000 + 1000;

  return formatRJCode(imageFolderId, originalRJCode);
};

module.exports = {
  RJ_CODE_PATTERN,
  extractRJCode,
  formatRJCode,
  getRJCodeImageFolder
};
