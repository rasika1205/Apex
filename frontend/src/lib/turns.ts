/** Lets the browser answer to the reader before the next piece of work. */
export const breathe = () => new Promise<void>((go) => setTimeout(go));

let begin: () => void;
/** The first page is on the screen. The 3D parts start after that, because they hold up the first picture. */
export const drawn = new Promise<void>((go) => { begin = go; });
setTimeout(begin!, 4000); // Also if the first page fails.

/** To call when the first page is in the document. */
export const showFirst = () => requestAnimationFrame(() => setTimeout(begin));

let last: Promise<unknown> = drawn;

/**
 * Heavy work takes turns: a piece starts when the one before it is done, wherever on the page it comes from.
 * So a page that builds many 3D objects can still be read, scrolled and clicked.
 */
export const inTurn = <Result>(work: () => Result | Promise<Result>): Promise<Result> => {
  const mine = last.then(breathe).then(work);
  last = mine.catch(() => undefined);
  return mine;
};
