import type { ReactNode } from "react";
import { staticPageMetadata } from "@/lib/seo/seo";

export const metadata = staticPageMetadata({
  title: "Get the App for iPhone and Android",
  description: "Download the free Connekyt app for iPhone and Android: book photographers, watch events live and find your own photos with a selfie.",
  path: "/get-app",
});

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
