import type { Metadata } from "next";
import HomeClient from "./HomeClient";
import AtAGlance from "./components/AtAGlance";
import { fetchDirectoryFacts } from "@/lib/seo/seo";

// The home page is a client component, so its metadata lives in this server wrapper.
export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

// Built ahead and refreshed in the background every ten minutes, so it is as fast as a plain file.
export const revalidate = 600;

export default async function Page() {
  return <HomeClient glance={<AtAGlance live={await fetchDirectoryFacts()} />} />;
}
