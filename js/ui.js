// js/ui.js
// Handles common UI rendering functions and utilities

const UI = {
    formatCurrency: (amount) => {
        const symbol = appStore.getSettings().currency || '₱';
        return `${symbol}${parseFloat(amount).toFixed(2)}`;
    },

    formatDate: (isoString) => {
        const date = new Date(isoString);
        return date.toLocaleDateString('en-US', {
            month: 'short', day: 'numeric', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
        });
    },

    showToast: (message, type = 'success') => {
        const container = document.getElementById('toast-container');
        const count = container.children.length;
        if(count > 3) container.removeChild(container.firstChild);

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        let icon = type === 'success' ? 'bx-check-circle' : 'bx-x-circle';
        if (type === 'warning') icon = 'bx-error-circle';

        toast.innerHTML = `<i class='bx ${icon}'></i><span>${message}</span>`;
        
        container.appendChild(toast);
        
        // Trigger animation
        setTimeout(() => toast.classList.add('show'), 10);

        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => {
                if (container.contains(toast)) {
                    container.removeChild(toast);
                }
            }, 300);
        }, 3000);
    },

    openModal: (modalId) => {
        const modal = document.getElementById(modalId);
        if (modal) modal.classList.add('active');
    },

    closeModal: (modalId) => {
        const modal = document.getElementById(modalId);
        if (modal) modal.classList.remove('active');
    },
    
    closeAllModals: () => {
        document.querySelectorAll('.modal').forEach(m => m.classList.remove('active'));
    },

    renderEmptyCartMessage: () => {
        return `
            <div class="empty-cart-message">
                <i class='bx bx-cart'></i>
                <p>Cart is empty</p>
                <p class="text-sm mt-1">Select items to start an order</p>
            </div>
        `;
    },

    getProductPlaceholderImage: (name) => {
        // Generate a simple gradient placeholder based on first letter
        const colors = [['#4F46E5', '#3730A3'], ['#10B981', '#059669'], ['#F59E0B', '#B45309'], ['#EF4444', '#B91C1C']];
        const initial = name ? name.charAt(0).toUpperCase() : '?';
        const colorIdx = initial.charCodeAt(0) % colors.length;
        return `https://ui-avatars.com/api/?name=${initial}&background=${colors[colorIdx][0].replace('#','')}&color=fff&size=140&font-size=0.5&bold=true`;
    },

    setupImageUpload: (dropzoneId, fileInputId, previewImgId, base64InputId) => {
        const dropzone = document.getElementById(dropzoneId);
        const fileInput = document.getElementById(fileInputId);
        const previewImg = document.getElementById(previewImgId);
        const b64Input = document.getElementById(base64InputId);

        dropzone.addEventListener('click', () => fileInput.click());
        
        dropzone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropzone.classList.add('dragover');
        });
        
        dropzone.addEventListener('dragleave', () => {
            dropzone.classList.remove('dragover');
        });
        
        dropzone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropzone.classList.remove('dragover');
            if (e.dataTransfer.files.length) {
                fileInput.files = e.dataTransfer.files;
                handleFileAccess(fileInput.files[0]);
            }
        });

        fileInput.addEventListener('change', () => {
            if (fileInput.files.length) {
                handleFileAccess(fileInput.files[0]);
            }
        });

        const handleFileAccess = (file) => {
            if(!file.type.startsWith('image/')) return UI.showToast('Please upload an image file.', 'error');
            
            const reader = new FileReader();
            reader.onload = (e) => {
                const b64 = e.target.result;
                previewImg.src = b64;
                previewImg.classList.remove('d-none');
                b64Input.value = b64;
            };
            reader.readAsDataURL(file);
        };
    },

    exportToExcel: (filename, dataArray) => {
        if (!dataArray || !dataArray.length) {
            UI.showToast("No data to export", "warning");
            return;
        }
        
        // Extract headers from first object
        const headers = Object.keys(dataArray[0]);
        
        let csvContent = "data:text/csv;charset=utf-8," 
            + headers.join(",") + "\n"
            + dataArray.map(e => {
                return headers.map(key => {
                    let cell = e[key] === null || e[key] === undefined ? "" : e[key];
                    if (typeof cell === 'object') {
                        cell = JSON.stringify(cell); // convert objects/arrays to string
                    }
                    cell = cell.toString().replace(/"/g, '""'); // escape double quotes
                    return `"${cell}"`;
                }).join(",");
            }).join("\n");

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `${filename}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
};

window.UI = UI;
