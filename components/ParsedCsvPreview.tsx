'use client';

interface ParsedCsvPreviewProps {
  parsedCsv?: string;
  parsedData?: any;
}

const ParsedCsvPreview = ({ parsedCsv, parsedData }: ParsedCsvPreviewProps) => {
  if (!parsedCsv) {
    return null;
  }

  const hasTableData =
    Array.isArray(parsedData) &&
    parsedData.length > 0 &&
    parsedData[0] &&
    typeof parsedData[0] === 'object';
  const columns = hasTableData ? Object.keys(parsedData[0]) : [];

  return (
    <div className="mb-4">
      <strong className="text-sm text-green-600 dark:text-green-400 block mb-2">
        ✅ 解析後的 CSV：
      </strong>
      <div className="bg-white dark:bg-gray-800 p-3 rounded border border-green-200 dark:border-green-800 overflow-auto max-h-96">
        {hasTableData && columns.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full text-xs border-collapse border border-gray-300 dark:border-gray-600">
              <thead>
                <tr className="bg-gray-100 dark:bg-gray-700">
                  {columns.map(column => (
                    <th
                      key={column}
                      className="border border-gray-300 dark:border-gray-600 px-3 py-2 text-left font-semibold text-gray-700 dark:text-gray-200"
                    >
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {parsedData.map((row: Record<string, string>, index: number) => (
                  <tr
                    key={index}
                    className="hover:bg-gray-50 dark:hover:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700"
                  >
                    {columns.map(column => (
                      <td
                        key={`${column}-${index}`}
                        className="border border-gray-300 dark:border-gray-600 px-3 py-2 text-gray-600 dark:text-gray-300"
                      >
                        {row[column] || <span className="text-gray-400">-</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
              無法解析為表格，顯示原始 CSV：
            </p>
            <pre className="text-xs whitespace-pre-wrap font-mono">{parsedCsv}</pre>
          </div>
        )}
      </div>
    </div>
  );
};

export default ParsedCsvPreview;

