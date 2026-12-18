import { useState } from "react";
import { useStore } from "../store";
import { getSupabase } from "../lib/supabase";
import { phoneConsent } from "../lib/phone";
import { maskPhone } from "../lib/reminders";

export function PhonePreferences() {
  const { settings, updateSettings, turnOffWhatsApp } = useStore();
  const [number, setNumber] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [retry, setRetry] = useState(0);
  const enabled = settings.channels.whatsapp;
  const available = import.meta.env.VITE_WHATSAPP_READY === "true";
  async function change(action: "request" | "verify" | "enable" | "disable") {
    if (busy || (!available && action !== "disable")) return;
    setBusy(true);
    setNote("");
    try {
      const auth = getSupabase().auth;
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
      if (!/^\+[1-9]\d{7,14}$/.test(number)) {
        setNote("Use a full international number including +.");
        return;
      }
      if (action === "request") {
        if (Date.now() < retry) {
          setNote("Wait one minute before requesting another code.");
          return;
        }
        setRetry(Date.now() + 60000);
        const { error } = await auth.updateUser({ phone: number });
        if (error) throw error;
        setSent(true);
        setNote("Enter the SMS code.");
        return;
      }
      if (!/^\d{6,10}$/.test(code)) {
        setNote("Enter the numeric code.");
        return;
      }
      const { data, error } = await auth.verifyOtp({
        phone: number,
        token: code,
        type: "phone_change",
      });
      if (
        error ||
        !data.user?.phone_confirmed_at ||
        data.user.phone?.replace(/^\+/, "") !== number.slice(1)
      )
        throw Error();
      setCode("");
      updateSettings({ phone: { country: "", number, verified: true } });
      setNote("Phone verified. Choose whether to opt in.");
    } catch {
      setNote(
        action === "verify"
          ? "Invalid or expired code. Try again."
          : "Could not save this request. Check your connection or retry later.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-2 py-4 text-sm">
      <h3>WhatsApp · {enabled ? "Opted in" : "Off"}</h3>
      {!available && <p>Sending is unavailable until provider approval.</p>}
      {available && !settings.phone?.verified && (
        <>
          <p>Verify your own WhatsApp number by SMS. This links it to your sign-in account.</p>
          <input
            type="tel"
            aria-label="International phone number"
            className="w-full rounded-lg border p-2"
            value={number}
            disabled={busy}
            onChange={(e) => {
              setNumber(e.target.value.trim());
              setSent(false);
              setCode("");
            }}
          />
          <button disabled={busy} onClick={() => change("request")}>
            {sent ? "Resend" : "Send"} SMS code
          </button>
          {sent && (
            <>
              <input
                aria-label="Verification code"
                autoComplete="one-time-code"
                inputMode="numeric"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="block w-full rounded-lg border p-2"
              />
              <button disabled={busy} onClick={() => change("verify")}>
                Verify code
              </button>
            </>
          )}
        </>
      )}
      {(enabled || (available && settings.phone?.verified)) && (
        <>
          <p>
            {maskPhone(settings.phone)} · Receive subscription names and dates for renewals, trials,
            cancellation deadlines and price increases. Reply STOP or opt out here.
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
