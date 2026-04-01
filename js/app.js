// js/app.js
// Main Application Logic

document.addEventListener('DOMContentLoaded', () => {
    // === DOM ELements ===
    
    // Layout
    const appContainer = document.getElementById('app-container');
    const loginScreen = document.getElementById('login-screen');
    const loginForm = document.getElementById('login-form');
    const btnLogout = document.getElementById('btn-logout');
    
    // Navigation & Layout
    const navItems = document.querySelectorAll('.nav-item');
    const viewSections = document.querySelectorAll('.view-section');
    const themeBtn = document.getElementById('theme-toggle');
    const datetimeDisplay = document.getElementById('datetime-display');

    // POS View
    const posGrid = document.getElementById('pos-product-grid');
    const posCategories = document.getElementById('pos-categories');
    const cartContainer = document.getElementById('cart-items-container');
    const globalSearch = document.getElementById('global-search');

    // Checkout
    const cartSubtotal = document.getElementById('cart-subtotal');
    const cartDiscount = document.getElementById('cart-discount');
    const cartTax = document.getElementById('cart-tax');
    const cartTotal = document.getElementById('cart-total');
    const btnClearCart = document.getElementById('btn-clear-cart');
    const btnCheckout = document.getElementById('btn-checkout');
    
    // Payment Modal
    const modalCheckout = document.getElementById('modal-checkout');
    const checkoutAmountDue = document.getElementById('checkout-amount-due');
    const checkoutCashReceived = document.getElementById('checkout-cash-received');
    const checkoutChange = document.getElementById('checkout-change');
    const methodBtns = document.querySelectorAll('.method-btn');
    const btnProcessPayment = document.getElementById('btn-process-payment');
    const qsContainer = document.getElementById('quick-amounts-container');

    // === Initialization ===
    
    let currentCategory = 'all';
    let currentPaymentMethod = 'Cash';

    const init = () => {
        setupAuth();
        setupNavigation();
        setupThemeToggle();
        startClock();
        loadSettings();
        
        // Setup Models closures
        setupModals();
        
        // Initial Render
        renderPOSCategories();
        renderProducts(appStore.getProducts());
        renderCart();
        
        // Listeners
        globalSearch.addEventListener('input', handleGlobalSearch);
        btnClearCart.addEventListener('click', () => {
            if(confirm('Clear current order?')) { appStore.clearCart(); renderCart(); }
        });
        btnCheckout.addEventListener('click', openCheckoutModal);
        
        document.getElementById('btn-hold-order').addEventListener('click', () => {
            if (appStore.getCart().length === 0) {
                UI.showToast("Cart is empty", "warning");
                return;
            }
            if(confirm("Hold this order and clear the cart?")) {
                const holder = { items: [...appStore.getCart()], discount: appStore.getDiscount() };
                appStore.data.cartHold.push(holder);
                appStore.clearCart();
                renderCart();
                UI.showToast(`Order placed on hold. Holds count: ${appStore.data.cartHold.length}`);
            }
        });

        // Resume could be added, but for now just clear and show held
        setupInventory();
        setupHistory();
        setupDiscountModal();
        setupBarcodeScanner();
    };

    // === Auth & User System ===
    const setupAuth = () => {
        const checkAuth = () => {
            const user = appStore.getCurrentUser();
            if (user) {
                loginScreen.classList.remove('active');
                appContainer.style.display = 'flex';
                document.getElementById('sidebar-username').textContent = user.name;
                document.getElementById('sidebar-role').textContent = user.role;
                document.getElementById('sidebar-avatar').textContent = user.name.charAt(0).toUpperCase();
            } else {
                loginScreen.classList.add('active');
                appContainer.style.display = 'none';
                document.getElementById('login-password').value = '';
            }
        };

        loginForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const u = document.getElementById('login-username').value;
            const p = document.getElementById('login-password').value;
            const res = appStore.login(u, p);
            if (res.success) {
                UI.showToast(`Welcome back, ${res.user.name}`);
                checkAuth();
            } else {
                UI.showToast(res.msg, "error");
            }
        });

        btnLogout.addEventListener('click', () => {
            if(confirm("Are you sure you want to log out?")) {
                appStore.logout();
                checkAuth();
            }
        });

        checkAuth();
    };

    // === Layout & Global Methods ===

    const setupNavigation = () => {
        navItems.forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                navItems.forEach(n => n.classList.remove('active'));
                item.classList.add('active');
                
                const viewId = item.getAttribute('data-view');
                viewSections.forEach(v => v.classList.remove('active'));
                document.getElementById('view-' + viewId).classList.add('active');

                // Re-render specific views to ensure fresh data
                if (viewId === 'inventory') renderInventory();
                if (viewId === 'history') renderHistory();
            });
        });
    };

    const setupThemeToggle = () => {
        const isDark = localStorage.getItem('pos_theme') === 'dark';
        if (isDark) document.documentElement.setAttribute('data-theme', 'dark');
        themeBtn.addEventListener('click', () => {
            const current = document.documentElement.getAttribute('data-theme');
            const target = current === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', target);
            localStorage.setItem('pos_theme', target);
        });
    };

    const startClock = () => {
        const updateTime = () => {
            const now = new Date();
            datetimeDisplay.textContent = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        };
        updateTime();
        setInterval(updateTime, 1000 * 60);
    };

    const setupModals = () => {
        document.querySelectorAll('.modal-close').forEach(btn => {
            btn.addEventListener('click', () => UI.closeAllModals());
        });
        // Click outside
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) UI.closeAllModals();
            });
        });
    };

    // === POS / Sales View ===

    const renderPOSCategories = () => {
        const categories = appStore.getCategories();
        posCategories.innerHTML = categories.map(cat => 
            `<button class="category-btn ${currentCategory === cat ? 'active' : ''}" data-cat="${cat}">${cat === 'all' ? 'All Items' : cat}</button>`
        ).join('');

        posCategories.querySelectorAll('.category-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                currentCategory = e.target.getAttribute('data-cat');
                renderPOSCategories(); // trigger re-render to update active state
                renderProducts(
                    currentCategory === 'all' 
                        ? appStore.getProducts() 
                        : appStore.getProducts().filter(p => p.category === currentCategory)
                );
            });
        });
    };

    const handleGlobalSearch = (e) => {
        const query = e.target.value.toLowerCase();
        let products = appStore.getProducts();
        if (currentCategory !== 'all') {
            products = products.filter(p => p.category === currentCategory);
        }
        if (query) {
            products = products.filter(p => p.name.toLowerCase().includes(query) || p.id.toLowerCase().includes(query) || (p.barcode && p.barcode.includes(query)));
        }
        renderProducts(products);
    };

    const renderProducts = (products) => {
        if (products.length === 0) {
            posGrid.innerHTML = `<div class="p-3 text-secondary text-center">No products found.</div>`;
            return;
        }
        
        posGrid.innerHTML = products.map(p => {
            const imgUrl = p.image || UI.getProductPlaceholderImage(p.name);
            const stockEmpty = p.stock <= 0;
            const stockLow = p.stock > 0 && p.stock <= 5;
            
            let badgeClass = stockEmpty ? 'empty' : (stockLow ? 'low' : '');
            let badgeText = stockEmpty ? 'Out of Stock' : (stockLow ? `Low Stock (${p.stock})` : `${p.stock} in Stock`);

            return `
                <div class="product-card ${stockEmpty ? 'disabled' : ''}" data-id="${p.id}" ${stockEmpty ? 'title="Out of stock"' : ''}>
                    <img src="${imgUrl}" alt="${p.name}" class="product-img" loading="lazy">
                    <div class="stock-badge ${badgeClass}">${badgeText}</div>
                    <div class="product-info">
                        <div class="product-title" title="${p.name}">${p.name}</div>
                        <div class="product-category">${p.category}</div>
                        <div class="product-price">${UI.formatCurrency(p.price)}</div>
                    </div>
                </div>
            `;
        }).join('');

        // Add Click listeners
        posGrid.querySelectorAll('.product-card:not(.disabled)').forEach(card => {
            card.addEventListener('click', () => {
                const id = card.getAttribute('data-id');
                const product = appStore.getProduct(id);
                if (appStore.addToCart(product)) {
                    renderCart();
                    // Optional small haptic/sound
                } else {
                    UI.showToast(`Cannot add ${product.name}. Stock limit reached.`, 'warning');
                }
            });
        });
    };

    const renderCart = () => {
        const cartItems = appStore.getCart();
        const totals = appStore.getCartTotals();
        
        // Top list
        if (cartItems.length === 0) {
            cartContainer.innerHTML = UI.renderEmptyCartMessage();
            btnCheckout.disabled = true;
        } else {
            btnCheckout.disabled = false;
            cartContainer.innerHTML = cartItems.map(item => {
                const img = item.image || UI.getProductPlaceholderImage(item.name);
                return `
                    <div class="cart-item">
                        <img src="${img}" class="cart-item-img">
                        <div class="cart-item-details">
                            <div class="cart-item-title">${item.name}</div>
                            <div class="cart-item-price">${UI.formatCurrency(item.price)} x ${item.qty}</div>
                        </div>
                        <div class="cart-item-controls">
                            <div class="qty-control">
                                <button class="qty-btn btn-minus" data-id="${item.id}"><i class='bx bx-minus'></i></button>
                                <input type="number" class="qty-input" data-id="${item.id}" value="${item.qty}" min="1">
                                <button class="qty-btn btn-plus" data-id="${item.id}"><i class='bx bx-plus'></i></button>
                            </div>
                            <div class="cart-item-total">${UI.formatCurrency(item.qty * item.price)}</div>
                        </div>
                    </div>
                `;
            }).join('');
            
            // Rebind controls
            cartContainer.querySelectorAll('.btn-minus').forEach(btn => {
                btn.addEventListener('click', (e) => updateCartQty(e.currentTarget.dataset.id, -1, true));
            });
            cartContainer.querySelectorAll('.btn-plus').forEach(btn => {
                btn.addEventListener('click', (e) => updateCartQty(e.currentTarget.dataset.id, 1, true));
            });
            cartContainer.querySelectorAll('.qty-input').forEach(input => {
                input.addEventListener('change', (e) => {
                    const el = e.currentTarget;
                    appStore.updateCartQty(el.dataset.id, parseInt(el.value) || 0);
                    renderCart();
                });
            });
        }

        // Totals mapping
        cartSubtotal.textContent = UI.formatCurrency(totals.subtotal);
        if(totals.discount > 0) {
            cartDiscount.textContent = `-${UI.formatCurrency(totals.discount)}`;
        } else {
            cartDiscount.textContent = UI.formatCurrency(0);
        }
        cartTax.textContent = UI.formatCurrency(totals.tax);
        cartTotal.textContent = UI.formatCurrency(totals.total);
    };

    const updateCartQty = (id, amount, isRelative) => {
        const item = appStore.getCart().find(i => i.id === id);
        if (item) {
            const newQty = isRelative ? item.qty + amount : amount;
            if(newQty > appStore.getProduct(id).stock) {
                 UI.showToast("Cannot exceed available stock.", "error"); 
            }
            appStore.updateCartQty(id, newQty);
            renderCart();
        }
    };

    // === Checkout Logic ===

    const openCheckoutModal = () => {
        if(appStore.getCart().length === 0) return;
        const totalDue = appStore.getCartTotals().total;
        checkoutAmountDue.textContent = UI.formatCurrency(totalDue);
        checkoutCashReceived.value = totalDue.toFixed(2);
        
        generateQuickAmounts(totalDue);
        calculateChange();
        
        UI.openModal('modal-checkout');
        
        // Auto select text
        setTimeout(() => checkoutCashReceived.select(), 100);
    };

    const generateQuickAmounts = (total) => {
        const amounts = [total, Math.ceil(total/10)*10, Math.ceil(total/50)*50, Math.ceil(total/100)*100, Math.ceil(total/500)*500, Math.ceil(total/1000)*1000];
        // filter unique, sort, and slice
        const uniqueAmounts = [...new Set(amounts)].filter(v => v >= total).sort((a,b)=>a-b).slice(0, 4);
        
        qsContainer.innerHTML = uniqueAmounts.map(val => 
            `<button class="quick-btn" data-val="${val}">${UI.formatCurrency(val)}</button>`
        ).join('');

        qsContainer.querySelectorAll('.quick-btn').forEach(btn => {
            btn.addEventListener('click', e => {
                checkoutCashReceived.value = parseFloat(e.target.dataset.val).toFixed(2);
                calculateChange();
            });
        });
    };

    const calculateChange = () => {
        const total = appStore.getCartTotals().total;
        const received = parseFloat(checkoutCashReceived.value) || 0;
        const change = received - total;
        
        if (change < 0 && currentPaymentMethod === 'Cash') {
            checkoutChange.textContent = "Insufficient Payment";
            checkoutChange.classList.remove('text-success');
            checkoutChange.classList.add('text-danger');
            btnProcessPayment.disabled = true;
        } else {
            checkoutChange.textContent = UI.formatCurrency(change > 0 ? change : 0);
            checkoutChange.classList.remove('text-danger');
            checkoutChange.classList.add('text-success');
            btnProcessPayment.disabled = false;
        }
    };

    methodBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            methodBtns.forEach(b => b.classList.remove('active'));
            e.currentTarget.classList.add('active');
            currentPaymentMethod = e.currentTarget.dataset.method;
            
            // Hide/show cash input
            const cashField = document.getElementById('cash-input-group');
            if (currentPaymentMethod === 'Cash' || currentPaymentMethod === 'Mixed') {
                cashField.classList.remove('d-none');
            } else {
                cashField.classList.add('d-none');
                const t = appStore.getCartTotals().total;
                checkoutCashReceived.value = t;
            }
            calculateChange();
        });
    });

    checkoutCashReceived.addEventListener('input', calculateChange);

    btnProcessPayment.addEventListener('click', () => {
        const received = parseFloat(checkoutCashReceived.value) || 0;
        const res = appStore.checkout(currentPaymentMethod, received);
        if (res.success) {
            UI.closeAllModals();
            UI.showToast("Payment Successful!");
            
            // Re-render fresh products in BG
            renderProducts(appStore.getProducts()); 
            
            printReceipt(res.transaction);
        } else {
            UI.showToast(res.msg, "error");
        }
    });

    // === Discount Modal === 
    const setupDiscountModal = () => {
        document.getElementById('btn-apply-discount').addEventListener('click', () => {
             const current = appStore.getDiscount();
             document.getElementById('discount-value').value = current.value || 0;
             document.querySelectorAll('#modal-discount .tab-btn').forEach(b => {
                if(b.dataset.type === current.type) b.classList.add('active');
                else b.classList.remove('active');
             });
             UI.openModal('modal-discount');
        });

        document.querySelectorAll('#modal-discount .tab-btn').forEach(b => {
            b.addEventListener('click', e => {
                document.querySelectorAll('#modal-discount .tab-btn').forEach(btn => btn.classList.remove('active'));
                e.currentTarget.classList.add('active');
            });
        });

        document.getElementById('btn-confirm-discount').addEventListener('click', () => {
            const type = document.querySelector('#modal-discount .tab-btn.active').dataset.type;
            const value = document.getElementById('discount-value').value;
            appStore.setDiscount(type, parseFloat(value) || 0);
            renderCart();
            UI.closeAllModals();
        });

        document.getElementById('btn-remove-discount').addEventListener('click', () => {
            appStore.setDiscount('percent', 0);
            renderCart();
            UI.closeAllModals();
        });
    };

    // === Inventory Management === 
    
    let isEditingProduct = false;

    const setupInventory = () => {
        const btnAdd = document.getElementById('btn-add-product');
        const btnManageCats = document.getElementById('btn-manage-categories');
        const btnClearInv = document.getElementById('btn-clear-inventory');
        const searchInv = document.getElementById('inventory-search');
        const filterCat = document.getElementById('inventory-category-filter');
        const form = document.getElementById('product-form');
        
        // Setup categories select
        const updateCats = () => {
            const html = appStore.getCategories().map(c => `<option value="${c}">${c}</option>`).join('');
            filterCat.innerHTML = `<option value="all">All Categories</option>` + html;
            document.getElementById('product-category').innerHTML = html; // Update datalist
            renderCategoryModal();
        };
        updateCats();

        const doRender = () => {
            let p = appStore.getProducts();
            if (filterCat.value !== 'all') p = p.filter(x => x.category === filterCat.value);
            const q = searchInv.value.toLowerCase();
            if (q) p = p.filter(x => x.name.toLowerCase().includes(q) || x.id.toLowerCase().includes(q));
            renderInventoryGrid(p);
        };
        
        searchInv.addEventListener('input', doRender);
        filterCat.addEventListener('change', doRender);

        // Upload Setup
        UI.setupImageUpload('image-dropzone', 'product-image-file', 'product-image-preview', 'product-image-base64');

        btnAdd.addEventListener('click', () => {
            isEditingProduct = false;
            document.getElementById('modal-product-title').innerText = "Add Product";
            form.reset();
            document.getElementById('product-id').value = '';
            document.getElementById('product-image-preview').src = '';
            document.getElementById('product-image-preview').classList.add('d-none');
            document.getElementById('product-image-base64').value = '';
            UI.openModal('modal-product');
        });

        document.getElementById('btn-save-product').addEventListener('click', () => {
            if(!form.checkValidity()) { form.reportValidity(); return; }
            
            const payload = {
                name: document.getElementById('product-name').value,
                category: document.getElementById('product-category').value,
                stock: parseInt(document.getElementById('product-stock').value),
                price: parseFloat(document.getElementById('product-price').value),
                image: document.getElementById('product-image-base64').value,
                barcode: document.getElementById('product-barcode').value || ''
            };

            const id = document.getElementById('product-id').value;
            if(isEditingProduct && id) {
                appStore.updateProduct(id, payload);
                UI.showToast("Product updated");
            } else {
                appStore.addProduct(payload);
                UI.showToast("Product added successfully");
            }
            
            updateCats();
            renderInventory(); // Refresh entire logic
            renderPOSCategories(); // In case new cat added
            UI.closeAllModals();
        });

        // Clear Inventory
        btnClearInv.addEventListener('click', () => {
            if(confirm("Are you sure you want to permanently delete ALL products in the inventory?")) {
                appStore.clearInventory();
                UI.showToast("Inventory cleared", "warning");
                renderInventory();
                renderPOSCategories();
                renderProducts(appStore.getProducts());
            }
        });

        // Category Management
        btnManageCats.addEventListener('click', () => {
            renderCategoryModal();
            UI.openModal('modal-categories');
        });

        document.getElementById('btn-add-category').addEventListener('click', () => {
            const input = document.getElementById('new-category-name');
            const val = input.value.trim();
            if(val) {
                if(appStore.addCategory(val)) {
                    UI.showToast(`Category ${val} added.`);
                    input.value = '';
                    updateCats();
                    renderPOSCategories();
                } else {
                    UI.showToast("Category already exists", "warning");
                }
            }
        });

        window.invDeleteCategory = (cat) => {
            if(confirm(`Delete category "${cat}"? Products in this category will become Uncategorized.`)) {
                if(appStore.deleteCategory(cat)) {
                    UI.showToast(`Category deleted`);
                    updateCats();
                    renderPOSCategories();
                    renderInventory();
                } else {
                    UI.showToast("Cannot delete this category", "error");
                }
            }
        };
    };

    const renderCategoryModal = () => {
        const list = document.getElementById('category-modal-list');
        list.innerHTML = appStore.getCategories().map(c => `
            <li class="flex-between p-3 border-radius" style="border: 1px solid var(--border-color); background: var(--bg-surface);">
                <span>${c}</span>
                ${c.toLowerCase() === 'uncategorized' ? '' : `<button class="btn-icon text-danger" onclick="window.invDeleteCategory('${c}')"><i class='bx bx-trash'></i></button>`}
            </li>
        `).join('');
    };

    const renderInventory = () => {
        renderInventoryGrid(appStore.getProducts());
    };

    const renderInventoryGrid = (products) => {
        const tbody = document.querySelector('#inventory-table tbody');
        if(products.length === 0){
             tbody.innerHTML = '<tr><td colspan="7" class="text-center text-secondary">No items available.</td></tr>';
             return;
        }

        tbody.innerHTML = products.map(p => {
             const img = p.image || UI.getProductPlaceholderImage(p.name);
             const badge = p.stock <= 0 ? `<span class="badge-tag badge-danger">Out of Stock</span>` 
                    : (p.stock <= 5 ? `<span class="badge-tag badge-warning">Low Stock</span>` : `<span class="badge-tag badge-success">In Stock</span>`);
             
             return `
             <tr>
                 <td><img src="${img}" class="inventory-img"></td>
                 <td class="text-bold">${p.name} <br> <small class="text-secondary">${p.id}</small></td>
                 <td>${p.category}</td>
                 <td class="text-primary text-bold">${UI.formatCurrency(p.price)}</td>
                 <td>
                    <div class="stock-control">
                        <button class="btn-icon text-danger" onclick="window.invUpdateStock('${p.id}', -1)"><i class='bx bx-minus'></i></button>
                        <span class="font-bold w-full text-center">${p.stock}</span>
                        <button class="btn-icon text-success" onclick="window.invUpdateStock('${p.id}', 1)"><i class='bx bx-plus'></i></button>
                    </div>
                 </td>
                 <td>${badge}</td>
                 <td>
                    <div class="action-buttons">
                        <button class="btn btn-secondary btn-icon" title="Edit" onclick="window.invEdit('${p.id}')"><i class='bx bx-edit-alt'></i></button>
                        <button class="btn btn-danger btn-icon" title="Delete" onclick="window.invDelete('${p.id}')"><i class='bx bx-trash'></i></button>
                    </div>
                 </td>
             </tr>`;
        }).join('');
    };

    // Keep global handlers for onclick attributes mapping
    window.invUpdateStock = (id, change) => {
        appStore.updateStock(id, change);
        renderInventory();
        renderProducts(appStore.getProducts()); // Reflect changes on POS side instantly
    };

    window.invDelete = (id) => {
        if(confirm(`Are you sure you want to delete this product?`)){
            appStore.deleteProduct(id);
            UI.showToast("Product deleted");
            renderInventory();
            renderProducts(appStore.getProducts());
        }
    };

    window.invEdit = (id) => {
        const p = appStore.getProduct(id);
        if(!p) return;
        isEditingProduct = true;
        document.getElementById('modal-product-title').innerText = "Edit Product";
        document.getElementById('product-id').value = p.id;
        document.getElementById('product-name').value = p.name;
        document.getElementById('product-barcode').value = p.barcode || '';
        document.getElementById('product-category').value = p.category;
        document.getElementById('product-stock').value = p.stock;
        document.getElementById('product-price').value = p.price;
        
        const preview = document.getElementById('product-image-preview');
        const b64 = document.getElementById('product-image-base64');
        if(p.image) {
            preview.src = p.image;
            preview.classList.remove('d-none');
            b64.value = p.image;
        } else {
            preview.classList.add('d-none');
            b64.value = '';
        }

        UI.openModal('modal-product');
    };


    // === History / Stats Logic ===

    const setupHistory = () => {
        const dFilt = document.getElementById('history-date');
        dFilt.valueAsDate = new Date();
        dFilt.addEventListener('change', renderHistory);
    };

    const renderHistory = () => {
        const txns = appStore.getTransactions();
        const dateFilter = document.getElementById('history-date').value;
        const targetDate = new Date(dateFilter).toLocaleDateString();

        let filteredTxns = txns.filter(t => new Date(t.date).toLocaleDateString() === targetDate);
        
        // Calculate Stats
        const completed = filteredTxns.filter(t => t.status === 'completed');
        const tSales = completed.reduce((sum, t) => sum + t.total, 0);
        const tItems = completed.reduce((sum, t) => sum + t.items.reduce((s,i)=>s+i.qty,0), 0);

        document.getElementById('stat-total-sales').textContent = UI.formatCurrency(tSales);
        document.getElementById('stat-transactions').textContent = completed.length;
        document.getElementById('stat-items-sold').textContent = tItems;

        renderHistoryList(filteredTxns);
    };

    const renderHistoryList = (txns) => {
        const tbody = document.querySelector('#history-table tbody');
        if(txns.length === 0){
             tbody.innerHTML = '<tr><td colspan="7" class="text-center text-secondary">No recorded transactions for this date.</td></tr>';
             return;
        }

        tbody.innerHTML = txns.map(t => {
            const isVoid = t.status === 'voided';
            return `
            <tr style="${isVoid ? 'opacity: 0.6; text-decoration: line-through;' : ''}">
                <td class="text-bold text-primary">${t.id}</td>
                <td><small>${UI.formatDate(t.date)}</small></td>
                <td>${t.items.length} items (${t.items.reduce((s,i)=>s+i.qty,0)} qty)</td>
                <td class="text-bold">${UI.formatCurrency(t.total)}</td>
                <td>${t.paymentMethod}</td>
                <td>${isVoid ? '<span class="badge-tag badge-danger">Voided</span>' : '<span class="badge-tag badge-success">Completed</span>'}</td>
                <td>
                    ${!isVoid ? `
                        <div class="action-buttons">
                            <button class="btn btn-secondary btn-icon" title="View Receipt" onclick="window.histViewReceipt('${t.id}')"><i class='bx bx-receipt'></i></button>
                            <button class="btn btn-danger btn-icon" title="Void Transaction" onclick="window.histVoid('${t.id}')"><i class='bx bx-block'></i></button>
                        </div>
                    ` : ''}
                </td>
            </tr>`;
        }).join('');
    };

    window.histVoid = (id) => {
        if(confirm('Are you sure you want to void this transaction? Stock will be returned to inventory.')) {
            if(appStore.voidTransaction(id)){
                UI.showToast("Transaction voided successfully", "warning");
                renderHistory();
            }
        }
    };

    window.histViewReceipt = (id) => {
        const txn = appStore.getTransactions().find(t => t.id === id);
        if(txn) printReceipt(txn);
    };

    // === Receipt Modal generation ===

    const printReceipt = (txn) => {
        const settings = appStore.getSettings();
        document.getElementById('receipt-store-name').innerText = settings.storeName;
        document.getElementById('receipt-store-address').innerText = settings.address;
        
        document.getElementById('receipt-id').innerText = txn.id;
        document.getElementById('receipt-date').innerText = UI.formatDate(txn.date);

        const tbody = document.getElementById('receipt-items-body');
        tbody.innerHTML = txn.items.map(item => `
            <tr>
                <td class="text-left">${item.name}<br><small>@${UI.formatCurrency(item.price)}</small></td>
                <td class="text-center">${item.qty}</td>
                <td class="text-right">${UI.formatCurrency(item.price * item.qty)}</td>
            </tr>
        `).join('');

        document.getElementById('receipt-subtotal').innerText = UI.formatCurrency(txn.subtotal);
        
        const dr = document.getElementById('receipt-discount-row');
        if(txn.discount > 0) {
            dr.classList.remove('d-none');
            document.getElementById('receipt-discount').innerText = `-${UI.formatCurrency(txn.discount)}`;
        } else {
            dr.classList.add('d-none');
        }

        document.getElementById('receipt-tax').innerText = UI.formatCurrency(txn.tax);
        document.getElementById('receipt-total').innerText = UI.formatCurrency(txn.total);
        document.getElementById('receipt-method').innerText = txn.paymentMethod;
        document.getElementById('receipt-amount-paid').innerText = UI.formatCurrency(txn.amountReceived);
        document.getElementById('receipt-change').innerText = UI.formatCurrency(txn.change);
        
        // simple SVG barcode simulation based on ID
        document.getElementById('barcode').innerHTML = `<text x="50" y="20" font-family="monospace" font-size="20" text-anchor="middle">*${txn.id}*</text>`;

        UI.openModal('modal-receipt');
    };

    // === Settings ===
    const loadSettings = () => {
        const s = appStore.getSettings();
        document.getElementById('setting-store-name').value = s.storeName;
        document.getElementById('setting-store-address').value = s.address;
        document.getElementById('setting-tax-rate').value = s.taxRate;
        document.getElementById('setting-currency').value = s.currency;
    };

    document.getElementById('btn-save-settings').addEventListener('click', () => {
        appStore.updateSettings({
            storeName: document.getElementById('setting-store-name').value,
            address: document.getElementById('setting-store-address').value,
            taxRate: parseFloat(document.getElementById('setting-tax-rate').value) || 0,
            currency: document.getElementById('setting-currency').value || '₱'
        });
        UI.showToast("Settings Updated Successfully");
        renderCart(); // recalculate taxes real time
    });

    // === Export & Reset Factory ===
    document.getElementById('btn-factory-reset').addEventListener('click', () => {
        if(confirm("!! WARNING !!\n\nAre you absolutely sure you want to RESET the entire system?\nThis will export your sales history and products to Excel (CSV), and then PERMANENTLY delete all records from this browser!\n\nThis cannot be undone!")) {
            
            // 1. Export Transacions
            const txns = appStore.getTransactions();
            
            // Format txns for CSV - flatten items array logic, or just let UI stringify it
            const flattenedTxns = txns.map(t => ({
                Receipt_ID: t.id,
                Date: new Date(t.date).toLocaleString(),
                Payment_Method: t.paymentMethod,
                Subtotal: t.subtotal,
                Discount: t.discount,
                Tax: t.tax,
                Grand_Total: t.total,
                Status: t.status,
                Items_Sold_Count: t.items.reduce((sum, i) => sum + i.qty, 0),
                Items_Detailed: t.items.map(i => `${i.qty}x ${i.name}`).join(' | ')
            }));
            UI.exportToExcel('SmartPOS_Transactions_Backup', flattenedTxns);

            // 2. Export Products
            UI.exportToExcel('SmartPOS_Inventory_Backup', appStore.getProducts());

            // 3. Clear Storage
            setTimeout(() => {
                localStorage.removeItem('SmartPOS_Data');
                alert("Data has been reset securely. The system will now reload.");
                window.location.reload();
            }, 1500); // give time for download to trigger
        }
    });

    // === Barcode Scanner Logic ===
    const setupBarcodeScanner = () => {
        let barcodeBuffer = '';
        let lastKeyTime = 0;

        document.addEventListener('keydown', (e) => {
            // Ignore if typing in an input explicitly, except if it's the global search
            // Sometimes scanners send 'Enter' but actually focus was lost. We capture global typing.
            const activeTag = document.activeElement.tagName.toLowerCase();
            const isInInput = activeTag === 'input' || activeTag === 'textarea';
            
            const now = Date.now();

            // If more than 50ms elapsed, reset buffer (typing is slow, scanner is fast)
            if (now - lastKeyTime > 50) {
                barcodeBuffer = '';
            }
            lastKeyTime = now;

            if (e.key === 'Enter') {
                if (barcodeBuffer.length > 2) { // arbitrary length to qualify as barcode
                    e.preventDefault();
                    handleBarcode(barcodeBuffer);
                    barcodeBuffer = '';
                }
            } else if (e.key.length === 1) { // valid chars
                barcodeBuffer += e.key;
            }
        });

        const handleBarcode = (code) => {
            // Check which view is open
            const posActive = document.getElementById('view-pos').classList.contains('active');
            const invActive = document.getElementById('view-inventory').classList.contains('active');
            
            if (posActive) {
                const product = appStore.getProductByBarcode(code);
                if (product) {
                    if (appStore.addToCart(product)) {
                        renderCart();
                        UI.showToast(`Scanned: ${product.name}`, "success");
                    } else {
                        UI.showToast(`Cannot add ${product.name}. Stock limit reached.`, "warning");
                    }
                } else {
                    UI.showToast(`Barcode ${code} not found`, "error");
                }
            } else if (invActive) {
                const search = document.getElementById('inventory-search');
                search.value = code;
                search.dispatchEvent(new Event('input'));
            }
        };
    };

    // START
    init();
});
