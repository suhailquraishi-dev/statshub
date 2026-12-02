"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import { Icon } from "../Icon";

/** A calm notice when the connection drops; votes and comments need it. */
export function OfflineNotice() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);
  if (!offline) return null;
  return (
    <div className="fp-offline" role="status">
      <div className="fp-container"><Icon icon={WifiOff} /> You&apos;re offline. You can keep reading; voting and comments will work again when you reconnect.</div>
    </div>
  );
}
