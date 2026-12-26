/** On large screens the whole page grows. This is by how much, see the root font size in styles/base.css. */
export const unit = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;

/** A length that grows with the page. */
export const rem = (pixels: number) => `${pixels / 16}rem`;
