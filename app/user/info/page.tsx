import react from "react";
import PhotographerInfoPage from "../../pages/photographer/info";
import { staticPageMetadata } from "@/lib/seo/seo";

export const metadata = staticPageMetadata({
  title: "Become a Photographer",
  description: "Join Connekyt as a photographer and get booked for events.",
  path: "/user/info",
  // A step of an old form, linked from nowhere.
  index: false,
});
const Page = () => {
  return <PhotographerInfoPage />;
}
export default Page;