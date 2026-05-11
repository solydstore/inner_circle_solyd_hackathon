"use client";

import React from "react";
import { CDPReactProvider, type Config } from "@coinbase/cdp-react";

interface CdpProviderProps {
  children: React.ReactNode;
}

export default function CdpProvider({ children }: CdpProviderProps) {
  const projectId = process.env.NEXT_PUBLIC_CDP_PROJECT_ID;

  if (!projectId) {
    return <>{children}</>;
  }

  const config: Config = {
    projectId,
    solana: {
      createOnLogin: true,
    },
    appName: "SOLYD",
    authMethods: [
      "email",
      "sms",
      "oauth:google",
      "oauth:apple",
      "oauth:x",
      "oauth:telegram",
    ],
  };

  return (
    <CDPReactProvider config={config}>
      {children}
    </CDPReactProvider>
  );
}