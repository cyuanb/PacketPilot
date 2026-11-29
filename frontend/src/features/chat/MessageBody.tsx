/** Render task headings and emphasis as React text; never interpret user/model HTML. */
import { parseMarkdownTable } from "./messageMarkdown";

export function MessageBody({ text }: { text: string }) {
  const inline = (line: string) =>
    line
      .split(/(\*\*[^*]+\*\*)/g)
      .map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <strong key={i}>{part.slice(2, -2)}</strong>
        ) : (
          part
        ),
      );
  const lines = text.split("\n");
  const blocks = [];
  let index = 0;
  while (index < lines.length) {
    const table = parseMarkdownTable(lines, index);
    if (table) {
      blocks.push(
        <div className="message-table-wrap" key={`table-${index}`}>
          <table>
            <thead>
              <tr>
                {table.headers.map((header, cell) => (
                  <th key={cell}>{inline(header)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex}>{inline(cell)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      index = table.next;
      continue;
    }
    const line = lines[index];
    if (/^#{1,4}\s/.test(line)) {
      blocks.push(
        <h4 key={index}>{inline(line.replace(/^#{1,4}\s+/, ""))}</h4>,
      );
    } else if (/^\s*[-*]\s/.test(line)) {
      blocks.push(
        <p className="message-list-line" key={index}>
          • {inline(line.replace(/^\s*[-*]\s+/, ""))}
        </p>,
      );
    } else if (/^\s*\d+\.\s/.test(line)) {
      blocks.push(
        <p className="message-numbered-line" key={index}>
          {inline(line.trim())}
        </p>,
      );
    } else if (/^\s*>\s?/.test(line)) {
      blocks.push(
        <blockquote key={index}>
          {inline(line.replace(/^\s*>\s?/, ""))}
        </blockquote>,
      );
    } else if (line.trim()) {
      blocks.push(<p key={index}>{inline(line)}</p>);
    } else {
      blocks.push(<div className="message-paragraph-gap" key={index} />);
    }
    index += 1;
  }
  return (
    <div className="message-body agent-message-body">
      {blocks}
    </div>
  );
}
