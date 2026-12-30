import { connection } from "next/server";
import { Landing } from "@/components/landing";
import { getFeaturedGift, getWall } from "@/lib/runs";

export default async function Home() {
  await connection();
  // If the database is down, the wish form and the rules still have to show.
  const [gift, wall] = await Promise.allSettled([getFeaturedGift(), getWall()]);
  if (gift.status === "rejected") console.error("Featured gift:", gift.reason);
  if (wall.status === "rejected") console.error("Wall:", wall.reason);
  return (
    <Landing
      gift={gift.status === "fulfilled" ? gift.value : null}
      failed={gift.status === "rejected"}
      wall={wall.status === "fulfilled" ? wall.value : null}
    />
  );
}
