/** The wish is the title of its page. Long ones get smaller type. */
export function Wish({ text }: { text: string }) {
  return <h1 className={text.length > 140 ? "wish wish-long" : "wish"}>{text}</h1>;
}
