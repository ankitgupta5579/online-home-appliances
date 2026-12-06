export default function DataTable({ columns, data, emptyMessage = "No records found." }) {
  if (!data || data.length === 0) {
    return (
      <div className="rounded-[12px] border border-bone bg-surface p-8 text-center text-sm text-muted">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-[12px] border border-bone bg-surface">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="border-b border-bone bg-bg/80 text-xs font-semibold uppercase tracking-wider text-muted">
          <tr>
            {columns.map((col) => (
              <th key={col.key} className="whitespace-nowrap px-4 py-3.5">
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-bone/70">
          {data.map((row, rowIndex) => (
            <tr
              key={row._id || row.id || rowIndex}
              className="transition-colors hover:bg-bg/50"
            >
              {columns.map((col) => (
                <td key={col.key} className="px-4 py-3.5 align-middle text-ink">
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
