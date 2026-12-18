"use client";

import { useState } from "react";
import { registerPushSubscription } from "./push-actions";

export function PushRegistration({ applicationServerKey }: { applicationServerKey: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function register() {
    setBusy(true);
    setMessage("");
    try {
      if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
        setMessage("Peramban ini belum mendukung notifikasi Narik Waras.");
        return;
      }
      if (await Notification.requestPermission() !== "granted") {
        setMessage("Izin notifikasi belum diberikan di peramban.");
        return;
      }
      const registration = await navigator.serviceWorker.register("/push-worker.js");
      const ready = registration.active ? registration : await navigator.serviceWorker.ready;
      const subscription = await ready.pushManager.getSubscription() ?? await ready.pushManager.subscribe({
        userVisibleOnly: true, applicationServerKey,
      });
      const { endpoint, keys } = subscription.toJSON();
      const saved = endpoint && keys?.p256dh && keys.auth
        && await registerPushSubscription(endpoint, keys.p256dh, keys.auth);
      setMessage(saved ? "Perangkat terdaftar untuk notifikasi." : "Perangkat belum bisa didaftarkan. Coba lagi.");
    } catch {
      setMessage("Perangkat belum bisa didaftarkan. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-2">
      <button type="button" onClick={register} disabled={busy}
        className="w-fit rounded-xl border border-teal-900 px-4 py-2 font-semibold text-teal-900 disabled:opacity-60">
        {busy ? "Mendaftarkan perangkat…" : "Daftarkan perangkat untuk notifikasi"}
      </button>
      {message && <p role="status" className="text-sm">{message}</p>}
    </div>
  );
}
