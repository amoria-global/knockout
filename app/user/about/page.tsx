import React from "react";
import About from "../../pages/about";
import { staticPageMetadata } from "@/lib/seo/seo";

export const metadata = staticPageMetadata({
  title: "About Us: Event Photography and Live Streaming from Kigali",
  description: "Amoria Connekyt is a Kigali-based platform by Amoria Global Tech for booking event photographers, watching events live and finding your own photos with a selfie.",
  path: "/user/about",
});

const AboutPage = () => {
  return (
    <div>
      <About />
    </div>
  );
};

export default AboutPage;
