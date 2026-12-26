import React from 'react';

/** Bold, italics, code and links inside a line. */
const inline = (text: string): React.ReactNode[] =>
  text.split(/(\*\*.+?\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^\s)]+\)|\*[^*\s][^*]*\*)/g).map((part, i) => {
    if (/^\*\*.+\*\*$/.test(part)) return <strong key={i}>{inline(part.slice(2, -2))}</strong>;
    if (/^`.+`$/.test(part)) return <code key={i}>{part.slice(1, -1)}</code>;
    if (/^\*[^*]+\*$/.test(part)) return <em key={i}>{part.slice(1, -1)}</em>;
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    return link ? <a key={i} className="link" href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a> : part;
  });

interface Item {
  depth: number;
  /** Missing in lists with bullets. */
  number?: number;
  text: string;
}

const ITEM = /^(\s*)(?:[-*•]|(\d+)[.)])\s+(.*)$/;

const List = ({ items }: { items: Item[] }) => {
  const [{ depth, number }] = items;
  const parts: { item: Item; below: Item[] }[] = [];
  for (const item of items) {
    // Bullets after a number belong to it, even if the agent did not move them to the right.
    if (item.depth > depth || (number !== undefined && item.number === undefined)) parts.at(-1)!.below.push(item);
    else parts.push({ item, below: [] });
  }
  const entries = parts.map(({ item, below }, i) => <li key={i}>{inline(item.text)}{below.length > 0 && <List items={below} />}</li>);
  return number === undefined ? <ul>{entries}</ul> : <ol start={number}>{entries}</ol>;
};

/** Shows the simple Markdown in which the agents write: headings, lists, bold, italics, code and links. */
export const RichText = ({ children }: { children: string }) => {
  const blocks: React.ReactNode[] = [];
  let lines: string[] = [];
  let items: Item[] = [];

  const close = () => {
    if (lines.length) blocks.push(<p key={blocks.length}>{lines.map((line, i) => <React.Fragment key={i}>{i > 0 && <br />}{inline(line)}</React.Fragment>)}</p>);
    if (items.length) blocks.push(<List key={blocks.length} items={items} />);
    lines = [];
    items = [];
  };

  children.replace(/\r/g, '').split('\n').forEach((line, i, all) => {
    const heading = line.match(/^\s*#{1,6}\s+(.*)$/);
    const item = line.match(ITEM);
    if (heading) {
      close();
      blocks.push(<h3 key={blocks.length}>{inline(heading[1])}</h3>);
    } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      close();
    } else if (item) {
      if (lines.length) close();
      items.push({ depth: item[1].length, number: item[2] ? Number(item[2]) : undefined, text: item[3] });
    } else if (!line.trim()) {
      // An empty line between two entries does not end a list.
      if (!items.length || !all.slice(i).find((next) => next.trim())?.match(ITEM)) close();
    } else if (items.length && /^\s+/.test(line)) {
      items.at(-1)!.text += ` ${line.trim()}`;
    } else {
      if (items.length) close();
      lines.push(line.trim());
    }
  });
  close();

  return <div className="rich">{blocks}</div>;
};
