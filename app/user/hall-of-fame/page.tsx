import React from "react";
import Gallery from "../../pages/gallery";
import { staticPageMetadata } from "@/lib/seo/seo";

export const metadata = staticPageMetadata({
  title: "Hall of Fame",
  description: "See the standout photographers, photos and moments from weddings, concerts and other events on Connekyt.",
  path: "/user/hall-of-fame",
});

// /user/gallery and /hall-of-fame lead here, see next.config.ts.
const HallOfFamePage = () => {
  return (
    <div>
      <Gallery />
    </div>
  );
};

export default HallOfFamePage;
