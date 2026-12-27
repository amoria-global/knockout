"use client";

import type { ReactNode } from "react";
import { THEME_SCRIPT, useThemedPage } from "@/lib/theme/theme";
import Footer from "../../components/footer";
import Navbar from "../../components/navbar";
import "../../components/sizes.css";
import "../../styles/base.css";
import "../explore.css";

/** The frame of the licence page: the bar, the theme and the footer. The text itself comes from the server. */
export default function Themed({ children }: { children: ReactNode }) {
  useThemedPage();
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Navbar themed />
      <main className="ln xp xl">{children}</main>
      <Footer />
    </>
  );
}
