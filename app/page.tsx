import type { Metadata } from "next";
import Landing from "./landing/Landing";
import { fetchLandingData } from "./landing/data";

export const metadata: Metadata = {
  description: "Discover creative talent in Rwanda, experience weddings, concerts and graduations live, find your photos with a selfie, and buy or sell unforgettable moments.",
  alternates: { canonical: "/" },
};

// Built ahead and refreshed in the background every ten minutes, so it is as fast as a plain file.
export const revalidate = 600;

export default async function Page() {
  return <Landing data={await fetchLandingData()} />;
}
