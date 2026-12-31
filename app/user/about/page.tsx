import About from '../../about/About';
import { staticPageMetadata } from "@/lib/seo/seo";

export const metadata = staticPageMetadata({
  title: "About Us: The MediaTech Marketplace from Kigali",
  description: "Connekyt is an all-in-one MediaTech marketplace by Amoria Global Tech in Kigali. Meet the company, its mission and the people it is made for.",
  path: "/user/about",
});

export default function AboutPage() { return <About />; }
