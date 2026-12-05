"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, Boxes, Plus, Save, Search, Trash2 } from "lucide-react";
import { createLocalRecord, deleteRecord, getRecordsForShop, type LocalRecord, saveRecord } from "@/lib/local-db";

const OWNER_SCOPE = "local-owner";
type Product = LocalRecord & { name: string; code: string; category: string; unit: string; purchasePrice: number; sellingPrice: number; stock: number; lowStock: number };

export default function ProductsPage() {
  const [items, setItems] = useState<Product[]>([]);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [category, setCategory] = useState("");
  const [unit, setUnit] = useState("Nos");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [stock, setStock] = useState("");
  const [lowStock, setLowStock] = useState("5");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function refresh() {
    const rows = await getRecordsForShop<Product>("products", OWNER_SCOPE);
    setItems(rows.sort((a,b) => a.name.localeCompare(b.name)));
  }
  useEffect(() => {
    let active = true;
    getRecordsForShop<Product>("products", OWNER_SCOPE).then(rows => {
      if (active) setItems(rows.sort((a,b) => a.name.localeCompare(b.name)));
    }).catch(e => { if (active) setError(e instanceof Error ? e.message : "Could not load products."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setMessage("");
    if (!name.trim()) { setError("பொருளின் பெயரை உள்ளிடுங்கள்."); return; }
    const values = [purchasePrice, sellingPrice, stock, lowStock].map(v => v.trim() === "" ? 0 : Number(v));
    if (values.some(v => !Number.isFinite(v) || v < 0)) { setError("விலை மற்றும் இருப்பு எண்கள் 0 அல்லது அதற்கு மேல் இருக்க வேண்டும்."); return; }
    try {
      const product = createLocalRecord(OWNER_SCOPE, {
        name: name.trim(), code: code.trim(), category: category.trim(), unit,
        purchasePrice: values[0], sellingPrice: values[1], stock: values[2], lowStock: values[3],
      }) as Product;
      await saveRecord("products", product);
      await refresh();
      setName(""); setCode(""); setCategory(""); setPurchasePrice(""); setSellingPrice(""); setStock(""); setLowStock("5");
      setMessage("பொருள் இந்த மொபைலில் சேமிக்கப்பட்டது.");
    } catch (e) { setError(e instanceof Error ? e.message : "சேமிக்க முடியவில்லை."); }
  }

  async function remove(product: Product) {
    if (!window.confirm(`“${product.name}” பொருளை நீக்க வேண்டுமா?`)) return;
    try { await deleteRecord("products", product.id); await refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : "நீக்க முடியவில்லை."); }
  }

  const filtered = useMemo(() => items.filter(p => [p.name,p.code,p.category].join(" ").toLowerCase().includes(search.toLowerCase())), [items,search]);

  return <main className="setup-page">
    <div className="setup-top"><a href="/JayaKumar-bill/" className="setup-back"><ArrowLeft size={17}/> Dashboard</a><span><Boxes size={15}/> Local inventory</span></div>
    <section className="setup-card inventory-card">
      <div className="setup-icon"><Boxes size={24}/></div><p className="setup-eyebrow">JAYAKUMAR BILL · INVENTORY</p>
      <h1>பொருட்கள் & இருப்பு</h1><p className="setup-intro">பொருட்களைச் சேர்த்து, விலை மற்றும் தற்போதைய இருப்பைப் பதிவு செய்யுங்கள். தரவு இந்த browser-ல் மட்டும் சேமிக்கப்படும்.</p>
      <form onSubmit={submit} className="setup-form">
        <label>பொருளின் பெயர் *<input value={name} onChange={e=>setName(e.target.value)} placeholder="உதா: Steel bureau" required maxLength={120}/></label>
        <label>Product code / SKU<input value={code} onChange={e=>setCode(e.target.value)} placeholder="விருப்பமான குறியீடு" maxLength={60}/></label>
        <label>Category<input value={category} onChange={e=>setCategory(e.target.value)} placeholder="உதா: Furniture" maxLength={80}/></label>
        <label>Unit<select value={unit} onChange={e=>setUnit(e.target.value)}><option>Nos</option><option>Kg</option><option>Gram</option><option>Metre</option><option>Feet</option><option>Box</option><option>Bag</option><option>Piece</option><option>Set</option><option>Litre</option></select></label>
        <div className="inventory-two"><label>Purchase price (₹)<input type="number" min="0" step="0.01" inputMode="decimal" value={purchasePrice} onChange={e=>setPurchasePrice(e.target.value)} placeholder="0.00"/></label><label>Selling price (₹)<input type="number" min="0" step="0.01" inputMode="decimal" value={sellingPrice} onChange={e=>setSellingPrice(e.target.value)} placeholder="0.00"/></label></div>
        <div className="inventory-two"><label>Opening stock<input type="number" min="0" step="0.001" inputMode="decimal" value={stock} onChange={e=>setStock(e.target.value)} placeholder="0"/></label><label>Low stock alert at<input type="number" min="0" step="0.001" inputMode="decimal" value={lowStock} onChange={e=>setLowStock(e.target.value)}/></label></div>
        {error && <p className="setup-error" role="alert">{error}</p>}{message && <p className="setup-success" role="status">{message}</p>}
        <button className="setup-save" type="submit"><Save size={18}/> பொருளைச் சேமிக்கவும்</button>
      </form>
      <div className="inventory-list-head"><div><h2>பதிவு செய்யப்பட்ட பொருட்கள்</h2><small>{items.length} பொருட்கள்</small></div><label className="inventory-search"><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="தேடுங்கள்"/></label></div>
      {loading ? <p className="setup-loading">Loading…</p> : filtered.length === 0 ? <p className="inventory-empty">இன்னும் பொருட்கள் பதிவு செய்யப்படவில்லை.</p> : <div className="inventory-items">{filtered.map(p=><article className="inventory-item" key={p.id}><div className="inventory-item-main"><strong>{p.name}</strong><small>{p.code || "No code"} · {p.category || "Uncategorised"}</small></div><div className="inventory-item-numbers"><strong>₹{p.sellingPrice.toLocaleString("en-IN")}</strong><small>Stock: {p.stock} {p.unit}</small></div><button type="button" className="inventory-delete" onClick={()=>remove(p)} aria-label={"Delete "+p.name}><Trash2 size={17}/></button></article>)}</div>}
      <div className="setup-note"><Boxes size={17}/><p><strong>முக்கியம்:</strong> இது ஆரம்ப Inventory பதிவு வசதி. இன்னும் invoice உருவாக்கும்போது stock தானாகக் குறையும் வசதி இணைக்கப்படவில்லை. இந்த browser data-க்கு இன்னும் Drive backup இல்லை.</p></div>
    </section><p className="setup-version">JayaKumar Bill · Inventory foundation</p>
  </main>;
}
