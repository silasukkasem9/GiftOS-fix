export interface User {
  id: number;
  email: string;
  name: string;
  role_id: number;
  role?: string;
  is_active: number;
  created_at: string;
}

export interface Category {
  id: number;
  name: string;
  description?: string;
  image_url?: string;
  is_active: number;
  created_at: string;
  product_count?: number;
}

export interface Product {
  id: number;
  name: string;
  description?: string;
  sku?: string;
  barcode?: string;
  category_id?: number;
  category_name?: string;
  sell_price: number;
  cost_price: number;
  image_url?: string;
  track_stock: number;
  is_active: number;
  stock_quantity?: number;
  low_stock_threshold?: number;
  created_at: string;
}

export interface Inventory {
  id: number;
  product_id: number;
  variant_id?: number;
  quantity: number;
  low_stock_threshold: number;
  product_name?: string;
  product_sku?: string;
  updated_at: string;
}

export interface Customer {
  id: number;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  membership_tier_id?: number;
  tier_name?: string;
  points: number;
  is_active: number;
  created_at: string;
}

export interface MembershipTier {
  id: number;
  name: string;
  min_points: number;
  discount_percent: number;
  points_per_currency: number;
  redemption_rate: number;
  is_active: number;
}

export interface Supplier {
  id: number;
  name: string;
  contact_name?: string;
  email?: string;
  phone?: string;
  address?: string;
  notes?: string;
  is_active: number;
  created_at: string;
}

export interface WrappingPackage {
  id: number;
  name: string;
  description?: string;
  price: number;
  is_active: number;
  created_at: string;
}

export interface Order {
  id: number;
  order_number: string;
  customer_id?: number;
  customer_name?: string;
  status: 'pending' | 'processing' | 'ready' | 'completed' | 'cancelled';
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total: number;
  payment_method?: string;
  payment_status: 'unpaid' | 'paid' | 'partial' | 'refunded';
  notes?: string;
  created_at: string;
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id?: number;
  item_type: 'product' | 'wrapping';
  name: string;
  quantity: number;
  unit_price: number;
  discount_amount: number;
  line_total: number;
}

export interface CartItem {
  id: string;
  product_id?: number;
  wrapping_package_id?: number;
  item_type: 'product' | 'wrapping';
  name: string;
  quantity: number;
  unit_price: number;
  discount_amount: number;
}

export interface DashboardMetrics {
  totalSales: number;
  totalRevenue: number;
  totalTransactions: number;
  totalProducts: number;
  totalCustomers: number;
  outstandingOrders: number;
  lowStockItems: number;
  pendingWrappingJobs: number;
  recentOrders: Order[];
  salesByDay: { date: string; total: number }[];
}
