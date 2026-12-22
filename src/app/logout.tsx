"use client";
import { LogOut } from "lucide-react";
import { useState } from "react";
export default function Logout() {
  const [busy, setBusy] = useState(false);
  return (
    <button
      className="logout"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const r = await fetch("/api/auth", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "logout" }),
          });
          if (!r.ok) throw Error();
          location.replace("/login");
        } catch {
          setBusy(false);
          window.alert("Could not sign out. Please try again.");
        }
      }}
    >
      <LogOut size={17} />
      Sign out
    </button>
  );
}
