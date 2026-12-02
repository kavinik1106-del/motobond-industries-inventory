export default function Table({ columns, rows, rowKey = '_id', emptyText = 'No records found', onRowClick }) {
  if (!rows?.length) {
    return (
      <div className="rounded-xl border border-dashed border-line px-4 py-10 text-center text-sm text-steel">
        {emptyText}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="data-table min-w-[720px]">
        <thead>
          <tr className="border-b border-line bg-slate-50/80">
            {columns.map((column) => (
              <th key={column.key} className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-steel">
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={typeof row[rowKey] === 'object' ? row[rowKey]?.toString() : row[rowKey]}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={`border-b border-line last:border-0 ${onRowClick ? 'cursor-pointer hover:bg-slate-50' : ''}`}
            >
              {columns.map((column) => (
                <td key={column.key} className="px-4 py-3 text-sm text-ink">
                  {column.render ? column.render(row) : row[column.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
