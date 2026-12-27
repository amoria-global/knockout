import type { Metadata } from "next";
import Landing from "./landing/Landing";
import { fetchLandingData } from "./landing/data";
import { homeMetadata } from "./landing/meta";

export const metadata: Metadata = homeMetadata("en");

// Built ahead and refreshed in the background every ten minutes, so it is as fast as a plain file.
export const revalidate = 600;

export default async function Page() {
  return <Landing data={await fetchLandingData()} />;
}
