'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/layout/Header';
import { Search, Plus, Minus, Trash2, ShoppingCart, Gift, ChevronDown, X, User } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';

interface Product {
  id: number; name: string; sell_price: number; sku?: string;
  category_name?: string; stock_quantity: number; track_stock: number;
}
interface Category { id: number; name: string; }
interface CartItem {
  id: string; product_id?: number; wrapping_package_id?: number;
  item_type: 'product' | 'wrapping'; name: string;
  quantity: number; unit_price: number; discount_amount: number;
}
interface Customer { id: number; name: string; email?: string; phone?: string; }

export default function PosPage() {
  const { toast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerResults, setCustomerResults] = useState<Customer[]>([]);
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [showPayment, setShowPayment] = useState(false);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    fetch('/api/products?active=1').then(r => r.json()).then(setProducts);
    fetch('/api/categories?active=1').then(r => r.json()).then(setCategories);
  }, []);

  const filtered = products.filter(p => {
    const matchSearch = !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.sku?.includes(search);
    const matchCat = !selectedCategory || String((p as any).category_id) === selectedCategory;
    return matchSearch && matchCat;
  });

  const addToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(i => i.product_id === product.id && i.item_type === 'product');
      if (existing) {
        return prev.map(i => i.id === existing.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, {
        id: `p${product.id}-${Date.now()}`, product_id: product.id,
        item_type: 'product', name: product.name,
        quantity: 1, unit_price: product.sell_price, discount_amount: 0
      }];
    });
  };

  const updateQty = (id: string, delta: number) => {
    setCart(prev => prev.map(i => i.id === id ? { ...i, quantity: Math.max(0, i.quantity + delta) } : i)
      .filter(i => i.quantity > 0));
  };

  const removeItem = (id: string) => setCart(prev => prev.filter(i => i.id !== id));

  const subtotal = cart.reduce((s, i) => s + i.quantity * i.unit_price - i.discount_amount, 0);
  const total = Math.max(0, subtotal - discount);

  const searchCustomers = useCallback(async (q: string) => {
    if (!q) { setCustomerResults([]); return; }
    const r = await fetch(`/api/customers?search=${encodeURIComponent(q)}`);
    setCustomerResults(await r.json());
  }, []);

  useEffect(() => {
    const t = setTimeout(() => searchCustomers(customerSearch), 300);
    return () => clearTimeout(t);
  }, [customerSearch, searchCustomers]);

  const handleCheckout = async () => {
    if (cart.length === 0) { toast('Cart is empty', 'warning'); return; }
    setProcessing(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_id: customer?.id || null,
          items: cart.map(i => ({
            product_id: i.product_id || null,
            wrapping_package_id: i.wrapping_package_id || null,
            item_type: i.item_type,
            name: i.name,
            quantity: i.quantity,
            unit_price: i.unit_price,
            discount_amount: i.discount_amount
          })),
          discount_amount: discount,
          payment_method: paymentMethod
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast(`Order ${data.order.order_number} complete!`, 'success');
      setCart([]);
      setDiscount(0);
      setCustomer(null);
      setShowPayment(false);
      // Refresh products stock
      fetch('/api/products?active=1').then(r => r.json()).then(setProducts);
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <>
      <Header title="Point of Sale" />
      <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        {/* Product panel */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', borderRight: '1px solid var(--border)', overflow: 'hidden' }}>
          {/* Search + filter */}
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', background: 'white' }}>
            <div style={{ display: 'flex', gap: 10, marginBottom: 10 }}>
              <div className="search-bar" style={{ flex: 1 }}>
                <Search className="search-icon" size={16} />
                <input className="form-input" placeholder="Search products, SKU…"
                  value={search} onChange={e => setSearch(e.target.value)}
                  style={{ paddingLeft: 38 }} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                className={`btn ${!selectedCategory ? 'btn-primary' : 'btn-ghost'}`}
                style={{ padding: '6px 14px', fontSize: 13 }}
                onClick={() => setSelectedCategory('')}
              >All</button>
              {categories.map(c => (
                <button key={c.id}
                  className={`btn ${selectedCategory === String(c.id) ? 'btn-primary' : 'btn-ghost'}`}
                  style={{ padding: '6px 14px', fontSize: 13 }}
                  onClick={() => setSelectedCategory(String(c.id))}
                >{c.name}</button>
              ))}
            </div>
          </div>

          {/* Products grid */}
          <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
            {filtered.length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '64px 0', fontSize: 14 }}>
                {products.length === 0
                  ? 'No products yet. Add products in the Products section.'
                  : 'No products match your search.'}
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
                {filtered.map(p => (
                  <button key={p.id} onClick={() => addToCart(p)}
                    style={{
                      background: 'white', border: '1.5px solid var(--border)',
                      borderRadius: 10, padding: 14, cursor: 'pointer',
                      textAlign: 'left', transition: 'all 0.15s ease',
                      display: 'flex', flexDirection: 'column', gap: 6
                    }}
                    onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--accent)')}
                    onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--border)')}
                  >
                    <div style={{
                      width: '100%', height: 72, background: 'var(--accent-light)',
                      borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: 'var(--accent)', fontSize: 28
                    }}>🎁</div>
                    <div style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.3 }}>{p.name}</div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--accent-dark)' }}>
                      ฿{p.sell_price.toLocaleString()}
                    </div>
                    {p.track_stock === 1 && (
                      <div style={{ fontSize: 11, color: p.stock_quantity <= 5 ? 'var(--danger)' : 'var(--text-muted)' }}>
                        Stock: {p.stock_quantity}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Cart panel */}
        <div style={{ width: 340, display: 'flex', flexDirection: 'column', background: 'white', overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 10 }}>
              <ShoppingCart size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Cart {cart.length > 0 && `(${cart.length})`}
            </div>
            {/* Customer search */}
            <div style={{ position: 'relative' }}>
              <div className="search-bar">
                <User className="search-icon" size={15} />
                <input className="form-input" placeholder="Customer (optional)"
                  value={customer ? customer.name : customerSearch}
                  onChange={e => { setCustomer(null); setCustomerSearch(e.target.value); }}
                  style={{ paddingLeft: 36, fontSize: 13 }} />
                {customer && (
                  <button onClick={() => { setCustomer(null); setCustomerSearch(''); }}
                    style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                    <X size={14} />
                  </button>
                )}
              </div>
              {customerResults.length > 0 && !customer && (
                <div style={{
                  position: 'absolute', top: '100%', left: 0, right: 0, background: 'white',
                  border: '1px solid var(--border)', borderRadius: 8, zIndex: 20,
                  boxShadow: '0 4px 16px rgba(0,0,0,0.1)', maxHeight: 160, overflowY: 'auto'
                }}>
                  {customerResults.map(c => (
                    <button key={c.id} onClick={() => { setCustomer(c); setCustomerResults([]); setCustomerSearch(''); }}
                      style={{ display: 'block', width: '100%', padding: '10px 14px', border: 'none', background: 'none', cursor: 'pointer', textAlign: 'left', fontSize: 13, borderBottom: '1px solid var(--border)' }}>
                      <div style={{ fontWeight: 600 }}>{c.name}</div>
                      {c.phone && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.phone}</div>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Cart items */}
          <div style={{ flex: 1, overflowY: 'auto', padding: 12 }}>
            {cart.length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '48px 0', fontSize: 13 }}>
                <ShoppingCart size={32} style={{ marginBottom: 8, opacity: 0.3 }} />
                <p>Cart is empty</p>
              </div>
            ) : cart.map(item => (
              <div key={item.id} style={{
                display: 'flex', gap: 8, alignItems: 'flex-start',
                padding: '10px 0', borderBottom: '1px solid var(--border)'
              }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{item.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    ฿{item.unit_price.toLocaleString()} each
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <button onClick={() => updateQty(item.id, -1)} className="btn btn-ghost"
                    style={{ padding: '4px 8px', fontSize: 12 }}><Minus size={12} /></button>
                  <span style={{ width: 24, textAlign: 'center', fontSize: 14, fontWeight: 700 }}>{item.quantity}</span>
                  <button onClick={() => updateQty(item.id, 1)} className="btn btn-ghost"
                    style={{ padding: '4px 8px', fontSize: 12 }}><Plus size={12} /></button>
                </div>
                <div style={{ textAlign: 'right', minWidth: 70 }}>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>
                    ฿{(item.quantity * item.unit_price - item.discount_amount).toLocaleString()}
                  </div>
                  <button onClick={() => removeItem(item.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--danger)', marginTop: 2 }}>
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Totals + checkout */}
          <div style={{ padding: 16, borderTop: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 8 }}>
              <span style={{ color: 'var(--text-muted)' }}>Subtotal</span>
              <span>฿{subtotal.toLocaleString()}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>Discount</span>
              <input type="number" min="0"
                className="form-input"
                style={{ flex: 1, padding: '6px 10px', fontSize: 13 }}
                value={discount || ''}
                onChange={e => setDiscount(Math.max(0, Number(e.target.value)))}
                placeholder="0"
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 17, fontWeight: 700, marginBottom: 16 }}>
              <span>Total</span>
              <span style={{ color: 'var(--accent-dark)' }}>฿{total.toLocaleString()}</span>
            </div>

            {!showPayment ? (
              <button
                className="btn btn-primary"
                style={{ width: '100%', justifyContent: 'center', fontSize: 15, padding: '12px' }}
                disabled={cart.length === 0}
                onClick={() => setShowPayment(true)}
              >
                Proceed to Payment
              </button>
            ) : (
              <div>
                <div style={{ marginBottom: 10 }}>
                  <label className="form-label">Payment Method</label>
                  <select className="form-select" value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>
                    <option value="cash">Cash</option>
                    <option value="card">Card</option>
                    <option value="transfer">Bank Transfer</option>
                    <option value="promptpay">PromptPay</option>
                  </select>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-ghost" style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => setShowPayment(false)}>Back</button>
                  <button className="btn btn-primary" style={{ flex: 2, justifyContent: 'center' }}
                    disabled={processing} onClick={handleCheckout}>
                    {processing ? 'Processing…' : 'Confirm Payment'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
