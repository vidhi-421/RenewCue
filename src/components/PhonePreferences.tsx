import { useState } from "react";
import { useStore } from "../store";
import { phoneConsent } from "../lib/phone";
import { maskPhone } from "../lib/reminders";

export function PhonePreferences() {
  const { settings, updateSettings, turnOffWhatsApp } = useStore();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const enabled = settings.channels.whatsapp;
  const available = import.meta.env.VITE_WHATSAPP_READY === "true";
  async function change(action: "enable" | "disable") {
    if (busy || (!available && action !== "disable")) return;
    setBusy(true);
    setNote("");
    try {
      if (action === "disable") {
        await phoneConsent(false);
        turnOffWhatsApp();
        setNote("WhatsApp off.");
        return;
      }
      if (action === "enable") {
        if (!settings.phone?.verified) return;
        await phoneConsent(true);
        updateSettings({ channels: { ...settings.channels, whatsapp: true } });
        setNote("Opted in. Confirm individual reminders on each service.");
        return;
      }
    } catch {
      setNote("Could not save consent. Check your account and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-2 py-4 text-sm">
      <h3>WhatsApp · {enabled ? "Opted in" : "Off"}</h3>
      {!available && <p>Sending is unavailable until provider approval.</p>}
      {available && !settings.phone?.verified && <p>Restricted to the authorized test account.</p>}
      {(enabled || (available && settings.phone?.verified)) && (
        <>
          <p>
            {maskPhone(settings.phone)} · Receive subscription names and dates for renewals, trials,
            and cancellation deadlines. Reply STOP or opt out here.
          </p>
          <button
            className="text-primary"
            disabled={busy}
            onClick={() => change(enabled ? "disable" : "enable")}
          >
            {enabled ? "Opt out" : "I agree to WhatsApp reminders"}
          </button>
        </>
      )}
      <p role="status">{busy ? "Saving…" : note}</p>
    </div>
  );
}
