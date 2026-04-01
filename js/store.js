// js/store.js
// Handles all data operations and LocalStorage persistence

const STORE_KEY = 'SmartPOS_Data';

const defaultData = {
    products: [
        { id: 'P001', name: 'Premium Coffee', category: 'Beverages', price: 150, stock: 45, image: '', barcode: '1001' },
        { id: 'P002', name: 'Croissant', category: 'Snacks', price: 85, stock: 20, image: '', barcode: '1002' },
        { id: 'P003', name: 'Fresh Salad', category: 'Meals', price: 220, stock: 15, image: '', barcode: '1003' },
        { id: 'P004', name: 'Grilled Sandwich', category: 'Meals', price: 180, stock: 0, image: '', barcode: '1004' },
        { id: 'P005', name: 'Iced Latte', category: 'Beverages', price: 160, stock: 5, image: '', barcode: '1005' },
        { id: 'P006', name: 'Chocolate Cake', category: 'Desserts', price: 190, stock: 12, image: '', barcode: '1006' },
        { id: 'P007', name: 'Blueberry Muffin', category: 'Snacks', price: 95, stock: 25, image: '', barcode: '1007' },
        { id: 'P008', name: 'Fruit Tea', category: 'Beverages', price: 140, stock: 30, image: '', barcode: '1008' }
    ],
    cart: [],
    transactions: [],
    settings: {
        storeName: 'Modern POS Store',
        address: '123 Example Street, City Central',
        taxRate: 12,
        currency: '₱'
    },
    categories: ['Beverages', 'Snacks', 'Meals', 'Desserts', 'Uncategorized'],
    discount: { type: 'percent', value: 0 },
    cartHold: [],
    currentUser: null // tracks logged-in user
};

const users = [
    { username: 'admin', password: '1234', role: 'Manager', name: 'Admin User' },
    { username: 'cashier', password: '1234', role: 'Cashier', name: 'James Loro' }
];

class Store {
    constructor() {
        this.data = this.loadData();
    }

    loadData() {
        const stored = localStorage.getItem(STORE_KEY);
        if (stored) {
            try {
                return { ...defaultData, ...JSON.parse(stored) };
            } catch (e) {
                console.error("Failed to parse LocalStorage", e);
                return { ...defaultData };
            }
        }
        return { ...defaultData };
    }

    save() {
        localStorage.setItem(STORE_KEY, JSON.stringify(this.data));
    }

    // --- Auth ---
    login(username, password) {
        const u = users.find(x => x.username.toLowerCase() === username.toLowerCase() && x.password === password);
        if (u) {
            this.data.currentUser = { ...u };
            this.save();
            return { success: true, user: u };
        }
        return { success: false, msg: "Invalid credentials" };
    }

    logout() {
        this.data.currentUser = null;
        this.save();
    }

    getCurrentUser() {
        return this.data.currentUser;
    }

    // --- Products ---
    getProducts() { return this.data.products; }

    getProduct(id) { return this.data.products.find(p => p.id === id); }

    getProductByBarcode(barcode) { return this.data.products.find(p => p.barcode === barcode); }

    addProduct(product) {
        product.id = 'P' + Date.now().toString().slice(-4);
        this.data.products.push(product);
        this.save();
        return product;
    }

    updateProduct(id, updates) {
        const index = this.data.products.findIndex(p => p.id === id);
        if (index !== -1) {
            this.data.products[index] = { ...this.data.products[index], ...updates };
            this.save();
            return true;
        }
        return false;
    }

    deleteProduct(id) {
        this.data.products = this.data.products.filter(p => p.id !== id);
        this.save();
    }
    
    clearInventory() {
        this.data.products = [];
        this.save();
    }

    updateStock(id, change) {
        const p = this.getProduct(id);
        if (p) {
            p.stock = Math.max(0, parseInt(p.stock) + change);
            this.save();
            return true;
        }
        return false;
    }

    // --- Categories ---
    getCategories() {
        // Ensure legacy dynamic categories also exist if user has old data
        const dynamicCats = [...new Set(this.data.products.map(p => p.category))];
        const storeCats = this.data.categories || ['Beverages', 'Snacks', 'Meals', 'Desserts', 'Uncategorized'];
        const allCats = [...new Set([...storeCats, ...dynamicCats])];
        
        // Sync them back just in case
        this.data.categories = allCats;
        return allCats;
    }

    addCategory(cat) {
        const cats = this.getCategories();
        if (!cats.find(c => c.toLowerCase() === cat.toLowerCase())) {
            this.data.categories.push(cat);
            this.save();
            return true;
        }
        return false;
    }

    deleteCategory(cat) {
        if(cat.toLowerCase() === 'uncategorized') return false; // Prevent deleting default
        this.data.categories = this.getCategories().filter(c => c.toLowerCase() !== cat.toLowerCase());
        
        // Re-assign products
        this.data.products.forEach(p => {
            if (p.category.toLowerCase() === cat.toLowerCase()) {
                p.category = 'Uncategorized';
            }
        });
        this.save();
        return true;
    }

    // --- Cart ---
    getCart() { return this.data.cart; }
    getDiscount() { return this.data.discount; }

    addToCart(product) {
        if (product.stock <= 0) return false;

        const existing = this.data.cart.find(item => item.id === product.id);
        if (existing) {
            if (existing.qty >= product.stock) return false; // Exceeds stock
            existing.qty += 1;
        } else {
            this.data.cart.push({ id: product.id, name: product.name, price: product.price, qty: 1, image: product.image });
        }
        this.save();
        return true;
    }

    updateCartQty(id, qty) {
        const item = this.data.cart.find(i => i.id === id);
        if (item) {
            const product = this.getProduct(id);
            if (qty > product.stock) qty = product.stock;
            if (qty <= 0) {
                this.removeFromCart(id);
            } else {
                item.qty = qty;
                this.save();
            }
        }
    }

    removeFromCart(id) {
        this.data.cart = this.data.cart.filter(i => i.id !== id);
        this.save();
    }

    clearCart() {
        this.data.cart = [];
        this.data.discount = { type: 'percent', value: 0 };
        this.save();
    }

    setDiscount(type, value) {
        this.data.discount = { type, value: parseFloat(value) || 0 };
        this.save();
    }

    getCartTotals() {
        const subtotal = this.data.cart.reduce((sum, item) => sum + (item.price * item.qty), 0);

        let discountAmt = 0;
        if (this.data.discount.type === 'percent') {
            discountAmt = subtotal * (this.data.discount.value / 100);
        } else {
            discountAmt = this.data.discount.value;
        }
        if (discountAmt > subtotal) discountAmt = subtotal;

        const afterDiscount = subtotal - discountAmt;
        const taxRate = parseFloat(this.data.settings.taxRate) / 100;
        const tax = afterDiscount * taxRate;
        const total = afterDiscount + tax;

        return { subtotal, discount: discountAmt, tax, total };
    }

    // --- Transactions ---
    checkout(method, amountReceived) {
        const totals = this.getCartTotals();
        if (this.data.cart.length === 0) return { success: false, msg: "Cart is empty" };
        if (amountReceived < totals.total) return { success: false, msg: "Insufficient payment" };

        const transaction = {
            id: 'TXN' + Date.now().toString().slice(-6),
            date: new Date().toISOString(),
            items: [...this.data.cart],
            ...totals,
            paymentMethod: method,
            amountReceived,
            change: amountReceived - totals.total,
            status: 'completed'
        };

        // Deduct stock
        this.data.cart.forEach(item => {
            const p = this.getProduct(item.id);
            if (p) p.stock -= item.qty;
        });

        this.data.transactions.unshift(transaction);
        this.clearCart();
        return { success: true, transaction };
    }

    getTransactions() { return this.data.transactions; }

    voidTransaction(id) {
        const txn = this.data.transactions.find(t => t.id === id);
        if (txn && txn.status === 'completed') {
            txn.status = 'voided';
            // Return stock
            txn.items.forEach(item => {
                const p = this.getProduct(item.id);
                if (p) p.stock += item.qty;
            });
            this.save();
            return true;
        }
        return false;
    }

    // --- Settings ---
    getSettings() { return this.data.settings; }
    updateSettings(settings) {
        this.data.settings = { ...this.data.settings, ...settings };
        this.save();
    }
}

window.appStore = new Store();
