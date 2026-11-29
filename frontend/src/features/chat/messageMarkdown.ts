export type MarkdownTable = {
  headers: string[];
  rows: string[][];
  next: number;
};

export function splitTableRow(line: string) {
  const value = line.trim();
  const withoutEdges =
    value.startsWith("|") && value.endsWith("|")
      ? value.slice(1, -1)
      : value;
  return withoutEdges.split("|").map((cell) => cell.trim());
}

export function isTableSeparator(line: string) {
  const cells = splitTableRow(line);
  return (
    cells.length > 0 &&
    cells.every((cell) => /^:?-{3,}:?$/.test(cell))
  );
}

export function parseMarkdownTable(
  lines: string[],
  start: number,
): MarkdownTable | null {
  const header = lines[start];
  const separator = lines[start + 1];
  if (
    !header?.includes("|") ||
    !separator?.includes("|") ||
    !isTableSeparator(separator)
  ) {
    return null;
  }
  const headers = splitTableRow(header);
  const rows: string[][] = [];
  let index = start + 2;
  while (index < lines.length && lines[index].includes("|")) {
    const cells = splitTableRow(lines[index]);
    if (
      cells.every((cell) => !cell) ||
      (cells.length !== headers.length && cells.length > headers.length)
    ) {
      break;
    }
    rows.push(
      Array.from({ length: headers.length }, (_, cell) => cells[cell] || ""),
    );
    index += 1;
  }
  return { headers, rows, next: index };
}
