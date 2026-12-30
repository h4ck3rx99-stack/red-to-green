import Link from "next/link";
import { Shell } from "@/components/shell";

export default function NotFound() {
  return (
    <Shell>
      <div className="message">
        <h1>There&apos;s nothing at this link.</h1>
        <p>Gift links are long and private. Check that you copied the whole thing.</p>
        <Link className="button" href="/">Go to the start</Link>
      </div>
    </Shell>
  );
}
