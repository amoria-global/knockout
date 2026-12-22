'use client';

import { useState } from 'react';
import { useServerInsertedHTML } from 'next/navigation';
import { createStyleRegistry, StyleRegistry } from 'styled-jsx';

/** Puts the styles written with <style jsx> into the page the server sends. Without it they arrive with the scripts and the page jumps. */
export default function StyledJsxRegistry({ children }: { children: React.ReactNode }) {
  const [registry] = useState(() => createStyleRegistry());
  useServerInsertedHTML(() => {
    const styles = registry.styles();
    registry.flush();
    return <>{styles}</>;
  });
  return typeof window === 'undefined' ? <StyleRegistry registry={registry}>{children}</StyleRegistry> : <>{children}</>;
}
