const csvValue = (value) => {
  const text = value == null ? '' : String(value);
  const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
};

export default function exportCsv(filename, columns, rows) {
  const content = [
    columns.map((column) => csvValue(column.label)).join(','),
    ...rows.map((row) => columns.map((column) => csvValue(column.value(row))).join(','))
  ].join('\r\n');
  const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
