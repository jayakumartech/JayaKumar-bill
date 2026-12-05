"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, Building2, CheckCircle2, LoaderCircle, Save, ShieldCheck } from "lucide-react";
import { createLocalRecord, getRecordsForShop, saveRecord, type LocalRecord } from "@/lib/local-db";

type ShopProfile = LocalRecord & {
  name: string;
  phone: string;
  address: string;
  gstin: string;
};

const OWNER_SCOPE = "local-owner";

export default function SetupPage() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [gstin, setGstin] = useState("");
  const [shop, setShop] = useState<ShopProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getRecordsForShop<ShopProfile>("shops", OWNER_SCOPE)
      .then((records) => {
        if (!active) return;
        const saved = records[0] ?? null;
        setShop(saved);
        if (saved) {
          setName(saved.name);
          setPhone(saved.phone);
          setAddress(saved.address);
          setGstin(saved.gstin);
        }
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not open local storage.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!name.trim()) {
      setError("Please enter your business name.");
      return;
    }

    setSaving(true);
    try {
      const profile = createLocalRecord(OWNER_SCOPE, {
        ...(shop ? { id: shop.id, createdAt: shop.createdAt } : {}),
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        gstin: gstin.trim().toUpperCase(),
      }) as ShopProfile;
      await saveRecord("shops", profile);
      setShop(profile);
      setMessage("Business profile saved on this device.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save your business profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="setup-page">
      <div className="setup-top"><a href="/JayaKumar-bill/" className="setup-back"><ArrowLeft size={17}/> Back to dashboard</a><span><ShieldCheck size={15}/> Device-local setup</span></div>
      <section className="setup-card">
        <div className="setup-icon"><Building2 size={24}/></div>
        <p className="setup-eyebrow">JAYAKUMAR BILL · FIRST STEP</p>
        <h1>Set up your business</h1>
        <p className="setup-intro">Add your shop details. This information is saved in this browser on this device, not in a cloud database.</p>
        {loading ? (
          <div className="setup-loading"><LoaderCircle size={19}/> Checking this device&apos;s database…</div>
        ) : (
          <form onSubmit={handleSubmit} className="setup-form">
            <label>Business / shop name <input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Sri Devi Metals & Furniture" required maxLength={100}/></label>
            <label>Mobile number <input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Enter contact number" inputMode="tel" maxLength={15}/></label>
            <label>Business address <textarea value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Shop address" rows={3} maxLength={300}/></label>
            <label>GSTIN <input value={gstin} onChange={(event) => setGstin(event.target.value)} placeholder="Optional GSTIN" maxLength={15}/></label>
            {error && <p className="setup-error" role="alert">{error}</p>}
            {message && <p className="setup-success" role="status"><CheckCircle2 size={17}/>{message}</p>}
            <button className="setup-save" type="submit" disabled={saving}>{saving ? <LoaderCircle size={18} className="spin"/> : <Save size={18}/>} {saving ? "Saving…" : shop ? "Update business profile" : "Save business profile"}</button>
          </form>
        )}
        {shop && <div className="setup-saved"><CheckCircle2 size={17}/><div><strong>Saved on this device</strong><small>Last updated: {new Date(shop.updatedAt).toLocaleString()}</small></div></div>}
        <div className="setup-note"><ShieldCheck size={17}/><p><strong>Your data stays local.</strong> It will not appear on another phone automatically. Google Drive backup and restore will be added in a later release.</p></div>
      </section>
      <p className="setup-version">JayaKumar Bill · Local-first foundation</p>
    </main>
  );
}
