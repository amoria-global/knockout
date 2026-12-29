import React from "react";
import { preload } from "react-dom";
import { AuthPage } from "../../../pages/auth/login";
import { staticPageMetadata } from "@/lib/seo/seo";

export const metadata = staticPageMetadata({
  title: "Sign In",
  description: "Sign in or manage access to your Amoria Connekyt account.",
  path: "/user/auth/login",
  index: false,
});

function App() {
  // The pictures on the wire, with the first answer instead of after the scripts.
  for (const f of ["login", "wire-2", "wire-1"]) preload(`/sign/${f}.webp`, { as: "image", fetchPriority: "high" });
  return (
    <AuthPage initialView="login" />
  );
}

export default App;
