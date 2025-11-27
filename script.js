// Set current date as default
document.getElementById('invoiceDate').valueAsDate = new Date();

// Add this function to generate sequential invoice numbers
function generateInvoiceNumber() {
    const invoices = JSON.parse(localStorage.getItem('invoices') || '[]');
    const lastInvoice = invoices[invoices.length - 1];

    if (lastInvoice && lastInvoice.invoiceNumber) {
        const lastNumber = parseInt(lastInvoice.invoiceNumber);
        return String(lastNumber + 1).padStart(4, '0');
    }

    return '0001'; // Start from 0001
}

// initialization to set invoice number
document.addEventListener('DOMContentLoaded', function() {
    document.getElementById('invoiceDate').valueAsDate = new Date();
    document.getElementById('invoiceNumber').value = generateInvoiceNumber();
});

// Initialize jsPDF
const { jsPDF } = window.jspdf;

// DOM Elements
const invoiceFormSection = document.getElementById('invoiceFormSection');
const invoicePreviewSection = document.getElementById('invoicePreviewSection');
const invoiceListSection = document.getElementById('invoiceListSection');
const invoiceForm = document.getElementById('invoiceForm');
const itemsTable = document.getElementById('itemsTable');
const invoicePreview = document.getElementById('invoicePreview');
const invoiceList = document.getElementById('invoiceList');
const alertContainer = document.getElementById('alertContainer');
const dbStatus = document.getElementById('dbStatus');
const invoiceCount = document.getElementById('invoiceCount');
const lastAction = document.getElementById('lastAction');

// Buttons
const newInvoiceBtn = document.getElementById('newInvoiceBtn');
const viewInvoicesBtn = document.getElementById('viewInvoicesBtn');
const printInvoiceBtn = document.getElementById('printInvoiceBtn');
const addItemBtn = document.getElementById('addItemBtn');
const previewInvoiceBtn = document.getElementById('previewInvoiceBtn');
const backToFormBtn = document.getElementById('backToFormBtn');
const saveToDBBtn = document.getElementById('saveToDBBtn');
const downloadPDFBtn = document.getElementById('downloadPDFBtn');
const backToDashboardBtn = document.getElementById('backToDashboardBtn');

// Global variable to track current editing invoice index
let currentEditingIndex = -1;

// Event Listeners
newInvoiceBtn.addEventListener('click', showInvoiceForm);
viewInvoicesBtn.addEventListener('click', showInvoiceList);
printInvoiceBtn.addEventListener('click', printCurrentInvoice);
addItemBtn.addEventListener('click', addItemRow);
previewInvoiceBtn.addEventListener('click', previewInvoice);
backToFormBtn.addEventListener('click', backToForm);
saveToDBBtn.addEventListener('click', saveInvoiceToDB);
downloadPDFBtn.addEventListener('click', downloadPDF);
backToDashboardBtn.addEventListener('click', backToDashboard);
invoiceForm.addEventListener('submit', handleFormSubmit);

// Initialize
checkDBStatus();
updateInvoiceCount();

// function to clear buyer information and items
function clearBuyerInfo() {
    // Clear buyer information
    document.getElementById('buyerName').value = '';
    document.getElementById('buyerAddress').value = '';
    document.getElementById('buyerGST').value = '';
    document.getElementById('buyerISD').value = '';
    
    // Clear items table (keep only one empty row)
    const tbody = itemsTable.querySelector('tbody');
    tbody.innerHTML = `
        <tr>
            <td><input type="text" class="form-control item-desc" placeholder="Item description" required></td>
            <td><input type="text" class="form-control item-hsn" placeholder="HSN/SAC" required></td>
            <td><input type="number" class="form-control item-qty" value="1" required></td>
            <td><input type="number" class="form-control item-advance" value="0" required></td>
            <td><input type="number" class="form-control item-amount" placeholder="Amount" required></td>
            <td><button type="button" class="btn btn-danger remove-item">Remove</button></td>
        </tr>
    `;
    
    // Reset tax rates to default
    document.getElementById('cgstRate').value = '9';
    document.getElementById('sgstRate').value = '9';
    
    // Generate new invoice number
    document.getElementById('invoiceNumber').value = generateInvoiceNumber();
    
    // Set current date
    document.getElementById('invoiceDate').valueAsDate = new Date();
    
    // Reset editing index
    currentEditingIndex = -1;
    
    // Add event listener to the remove button
    const removeButton = tbody.querySelector('.remove-item');
    removeButton.addEventListener('click', function() {
        const row = this.closest('tr');
        // Only remove if there's more than one row
        if (tbody.querySelectorAll('tr').length > 1) {
            row.parentNode.removeChild(row);
        }
    });
}

// Modified showInvoiceForm function
function showInvoiceForm() {
    clearBuyerInfo(); // Clear buyer info when showing form
    invoiceFormSection.classList.remove('hidden');
    invoicePreviewSection.classList.add('hidden');
    invoiceListSection.classList.add('hidden');
    lastAction.textContent = 'Creating new invoice';
}

// Functions
function showAlert(message, type) {
    const alert = document.createElement('div');
    alert.className = `alert alert-${type}`;
    alert.textContent = message;
    alertContainer.appendChild(alert);

    setTimeout(() => {
        alert.remove();
    }, 5000);
}

function showInvoiceList() {
    invoiceFormSection.classList.add('hidden');
    invoicePreviewSection.classList.add('hidden');
    invoiceListSection.classList.remove('hidden');
    loadInvoices();
    lastAction.textContent = 'Viewing invoice list';
}

function backToDashboard() {
    invoiceFormSection.classList.remove('hidden');
    invoicePreviewSection.classList.add('hidden');
    invoiceListSection.classList.add('hidden');
    lastAction.textContent = 'Returned to dashboard';
}

function addItemRow() {
    const tbody = itemsTable.querySelector('tbody');
    const newRow = document.createElement('tr');
    newRow.innerHTML = `
        <td><input type="text" class="form-control item-desc" placeholder="Item description" required></td>
        <td><input type="text" class="form-control item-hsn" placeholder="HSN/SAC" required></td>
        <td><input type="number" class="form-control item-qty" value="1" required></td>
        <td><input type="number" class="form-control item-advance" value="0" required></td>
        <td><input type="number" class="form-control item-amount" placeholder="Amount" required></td>
        <td><button type="button" class="btn btn-danger remove-item">Remove</button></td>
    `;
    tbody.appendChild(newRow);

    // event listener to the remove button
    newRow.querySelector('.remove-item').addEventListener('click', function () {
        const row = this.closest('tr');
        // Only remove if there's more than one row
        if (tbody.querySelectorAll('tr').length > 1) {
            tbody.removeChild(row);
        }
    });
}

// Add event listeners to existing remove buttons
document.querySelectorAll('.remove-item').forEach(button => {
    button.addEventListener('click', function () {
        const row = this.closest('tr');
        const tbody = row.parentNode;
        // Only remove if there's more than one row
        if (tbody.querySelectorAll('tr').length > 1) {
            row.parentNode.removeChild(row);
        }
    });
});

function calculateTotals() {
    let subtotal = 0;
    const itemRows = itemsTable.querySelectorAll('tbody tr');

    itemRows.forEach(row => {
        const amount = parseFloat(row.querySelector('.item-amount').value) || 0;
        subtotal += amount;
    });

    const cgstRate = parseFloat(document.getElementById('cgstRate').value) || 0;
    const sgstRate = parseFloat(document.getElementById('sgstRate').value) || 0;

    const cgstAmount = (subtotal * cgstRate) / 100;
    const sgstAmount = (subtotal * sgstRate) / 100;
    const grandTotal = subtotal + cgstAmount + sgstAmount;

    return {
        subtotal,
        cgstAmount,
        sgstAmount,
        grandTotal
    };
}

function previewInvoice() {
    const totals = calculateTotals();
    
    // Calculate advance total
    const advanceTotal = Array.from(itemsTable.querySelectorAll('tbody tr')).reduce((sum, row) => {
        return sum + (parseFloat(row.querySelector('.item-advance').value) || 0);
    }, 0);
    
    // Calculate final amount after advance deduction
    const finalAmount = totals.grandTotal - advanceTotal;

    // Generate invoice preview HTML matching the PDF design exactly
    invoicePreview.innerHTML = `
        <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; border: 1px solid #ddd;">
            <!-- Header Section - TAX INVOICE in table with sky blue background -->
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 0;">
                <tr>
                    <td class="sky-blue-bg" style="padding: 15px; border: 1px solid #000; position: relative; background-color: #87CEEB;">
                        <h1 style="font-size: 24px; margin: 0; font-weight: bold; text-align: center;">TAX INVOICE</h1>
                        <div style="position: absolute; right: 15px; top: 50%; transform: translateY(-50%); text-align: right;">
                            <p style="margin: 2px 0; font-weight: bold;">INVOICE NO : ${document.getElementById('invoiceNumber').value}</p>
                            <p style="margin: 2px 0; font-weight: bold;">DATE : ${formatDate(document.getElementById('invoiceDate').value)}</p>
                        </div>
                    </td>
                </tr>
            </table>
            
            <!-- Seller Information - Centered -->
            <table style="width: 100%; border-collapse: collapse; margin: 0; border: 1px solid #000;">
                <tr>
                    <td style="padding: 15px; text-align: center;">
                        <p style="margin: 2px 0; font-weight: bold; font-size: 30px;">${document.getElementById('sellerName').value}</p>
                        <p style="margin: 2px 0; white-space: pre-line;">${document.getElementById('sellerAddress').value}</p>
                        <p style="margin: 2px 0;"><strong>GSTIN:</strong> ${document.getElementById('sellerGST').value}</p>
                        <p style="margin: 2px 0;"><strong>PAN NO. -</strong> ${document.getElementById('sellerPAN').value}</p>
                    </td>
                </tr>
            </table>
            
            <!-- Buyer Information - Left Aligned -->
            <table style="width: 100%; border-collapse: collapse; margin: 0; border: 1px solid #000;">
                <tr>
                    <td style="padding: 15px; text-align: left;">
                        <p style="margin: 2px 0; font-weight: bold; font-size: 16px;">Name & Address of Recipient(Place of Supply).</p>
                        <p style="margin: 2px 0; font-weight: bold;">${document.getElementById('buyerName').value}</p>
                        <p style="margin: 2px 0; white-space: pre-line;">${document.getElementById('buyerAddress').value}</p>
                        <p style="margin: 2px 0;"><strong>GSTIN:</strong> ${document.getElementById('buyerGST').value}</p>
                        <p style="margin: 2px 0;"><strong>ISD No/ Status:</strong> ${document.getElementById('buyerISD').value}</p>
                    </td>
                </tr>
            </table>
            
            <!-- Items Table -->
            <table style="width: 100%; border-collapse: collapse; margin: 0; border: 1px solid #000;">
                <thead>
                    <tr>
                        <th class="header-bg" style="border: 1px solid #000; padding: 10px; text-align: left; font-weight: bold; background-color: #f0f0f0;">Particulars (Descriptions & Specifications)</th>
                        <th class="header-bg" style="border: 1px solid #000; padding: 10px; text-align: center; font-weight: bold; background-color: #f0f0f0;">HSN / SAC</th>
                        <th class="header-bg" style="border: 1px solid #000; padding: 10px; text-align: center; font-weight: bold; background-color: #f0f0f0;">Qty</th>
                        <th class="header-bg" style="border: 1px solid #000; padding: 10px; text-align: center; font-weight: bold; background-color: #f0f0f0;">Advance</th>
                        <th class="header-bg" style="border: 1px solid #000; padding: 10px; text-align: right; font-weight: bold; background-color: #f0f0f0;">Amount</th>
                    </tr>
                </thead>
                <tbody>
                    ${Array.from(itemsTable.querySelectorAll('tbody tr')).map(row => `
                        <tr>
                            <td style="border: 1px solid #000; padding: 10px;">${row.querySelector('.item-desc').value}</td>
                            <td style="border: 1px solid #000; padding: 10px; text-align: center;">${row.querySelector('.item-hsn').value}</td>
                            <td style="border: 1px solid #000; padding: 10px; text-align: center;">${row.querySelector('.item-qty').value}</td>
                            <td style="border: 1px solid #000; padding: 10px; text-align: center;">${row.querySelector('.item-advance').value}</td>
                            <td style="border: 1px solid #000; padding: 10px; text-align: right;">₹ ${parseFloat(row.querySelector('.item-amount').value).toLocaleString('en-IN')}</td>
                        </tr>
                    `).join('')}
                </tbody>
                <tfoot>
                    <tr>
                        <td colspan="3" style="border: 1px solid #000; padding: 10px; text-align: left; font-weight: bold;">Total</td>
                        <td style="border: 1px solid #000; padding: 10px; text-align: center; font-weight: bold;">${advanceTotal.toLocaleString('en-IN')}</td>
                        <td style="border: 1px solid #000; padding: 10px; text-align: right; font-weight: bold;">₹ ${totals.subtotal.toLocaleString('en-IN')}</td>
                    </tr>
                </tfoot>
            </table>
            
            <!-- Bank Details and Tax Summary -->
            <table style="width: 100%; border-collapse: collapse; margin: 0;">
                <tr>
                    <td style="width: 55%; padding: 0; vertical-align: top;">
                        <div style="padding: 15px;">
                            <p style="margin: 5px 0;">Thanks for your business.</p>
                            <p style="margin: 5px 0; font-weight: bold;">Bank Details</p>
                            <p style="margin: 2px 0;"><strong>A/C No -</strong> ${document.getElementById('accountNumber').value}</p>
                            <p style="margin: 2px 0;"><strong>Bank Name -</strong> ${document.getElementById('bankName').value}</p>
                            <p style="margin: 2px 0;"><strong>Branch & Code No -</strong> ${document.getElementById('branchCode').value}</p>
                            <p style="margin: 2px 0;"><strong>Branch Address -</strong> ${document.getElementById('branchAddress').value}</p>
                            <p style="margin: 2px 0;"><strong>IFSC: -</strong> ${document.getElementById('ifscCode').value}</p>
                            <p style="margin: 2px 0;"><strong>SWIFT CODE -</strong> ${document.getElementById('swiftCode').value}</p>
                        </div>
                    </td>
                    <td style="width: 45%; padding: 0; vertical-align: top;">
                        <table style="width: 100%; border-collapse: collapse; border: 1px solid #000;">
                            <tr>
                                <td style="padding: 15px;">
                                    <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                                        <span>Add : CGST @ ${document.getElementById('cgstRate').value}%</span>
                                        <span>₹ ${totals.cgstAmount.toLocaleString('en-IN')}</span>
                                    </div>
                                    <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                                        <span>SGST @ ${document.getElementById('sgstRate').value}%</span>
                                        <span>₹ ${totals.sgstAmount.toLocaleString('en-IN')}</span>
                                    </div>
                                    <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: 16px; margin-top: 15px; border-top: 2px solid #000; padding-top: 8px;">
                                        <span>Grand Total</span>
                                        <span>₹ ${totals.grandTotal.toLocaleString('en-IN')}</span>
                                    </div>
                                    ${advanceTotal > 0 ? `
                                    <!-- Final Amount after Advance Deduction - Only show if advance > 0 -->
                                    <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: 16px; margin-top: 10px; border-top: 1px solid #000; padding-top: 8px; color: #d00;">
                                        <span>Final Amount (After Advance)</span>
                                        <span>₹ ${finalAmount.toLocaleString('en-IN')}</span>
                                    </div>
                                    ` : ''}
                                </td>
                            </tr>
                        </table>
                    </td>
                </tr>
            </table>
            
            <!-- Amount in Words -->
            <div style="margin-top: 20px; border: 1px solid #000; padding: 10px;">
                <p style="margin: 5px 0;"><strong>Total Amount (NR - In Words):</strong></p>
                <p style="margin: 5px 0; font-weight: bold;">${numberToWords(advanceTotal > 0 ? finalAmount : totals.grandTotal)}</p>
            </div>
            
            <!-- Signature Section -->
            <div style="margin-top: 40px; display: flex; justify-content: space-between;">
                <div></div>
                <div style="text-align: center;">
                    <p style="margin: 5px 0;">For ${document.getElementById('sellerName').value}</p>
                    <div style="margin-top: 60px;">
                        <p style="margin: 5px 0; font-weight: bold;">Aniruddha Jana</p>
                        <p style="margin: 5px 0;">Authorised Signatory</p>
                    </div>
                </div>
            </div>
        </div>
    `;

    invoiceFormSection.classList.add('hidden');
    invoicePreviewSection.classList.remove('hidden');
    lastAction.textContent = 'Previewing invoice';
}

function formatDate(dateString) {
    const date = new Date(dateString);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
}

function backToForm() {
    invoicePreviewSection.classList.add('hidden');
    invoiceFormSection.classList.remove('hidden');
    lastAction.textContent = 'Editing invoice form';
}

function handleFormSubmit(e) {
    e.preventDefault();
    previewInvoice();
}

function numberToWords(number) {
    // Simple implementation for number to words conversion
    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
    const teens = ['Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    if (number === 0) return 'Zero Rupees Only';

    let words = '';

    // Handle rupees part
    let rupees = Math.floor(number);

    if (rupees >= 10000000) {
        const crores = Math.floor(rupees / 10000000);
        words += numberToWordsWithoutSuffix(crores) + ' Crore ';
        rupees %= 10000000;
    }

    if (rupees >= 100000) {
        const lakhs = Math.floor(rupees / 100000);
        words += numberToWordsWithoutSuffix(lakhs) + ' Lakh ';
        rupees %= 100000;
    }

    if (rupees >= 1000) {
        const thousands = Math.floor(rupees / 1000);
        words += numberToWordsWithoutSuffix(thousands) + ' Thousand ';
        rupees %= 1000;
    }

    if (rupees >= 100) {
        const hundreds = Math.floor(rupees / 100);
        words += numberToWordsWithoutSuffix(hundreds) + ' Hundred ';
        rupees %= 100;
    }

    if (rupees > 0) {
        if (words !== '') words += 'and ';

        if (rupees < 10) {
            words += ones[rupees];
        } else if (rupees < 20) {
            words += teens[rupees - 10];
        } else {
            words += tens[Math.floor(rupees / 10)];
            if (rupees % 10 > 0) {
                words += ' ' + ones[rupees % 10];
            }
        }
    }

    // Handle paise part
    const paise = Math.round((number - Math.floor(number)) * 100);
    if (paise > 0) {
        if (words !== '') words += ' and ';
        words += numberToWordsWithoutSuffix(paise) + ' Paise';
    }

    return words.trim() + ' Rupees Only';
}

// Helper function to convert numbers without adding "Rupees Only" suffix
function numberToWordsWithoutSuffix(number) {
    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
    const teens = ['Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    if (number === 0) return 'Zero';

    let words = '';

    if (number >= 100) {
        const hundreds = Math.floor(number / 100);
        words += ones[hundreds] + ' Hundred ';
        number %= 100;
    }

    if (number > 0) {
        if (words !== '') words += 'and ';

        if (number < 10) {
            words += ones[number];
        } else if (number < 20) {
            words += teens[number - 10];
        } else {
            words += tens[Math.floor(number / 10)];
            if (number % 10 > 0) {
                words += ' ' + ones[number % 10];
            }
        }
    }

    return words.trim();
}
function checkDBStatus() {
    // In a real application, this would check the MongoDB connection
    // For this demo, we'll simulate a successful connection
    setTimeout(() => {
        dbStatus.textContent = 'Connected';
        dbStatus.style.color = 'green';
    }, 1000);
}

function updateInvoiceCount() {
    // In a real application, this would query the database
    // For this demo, we'll use localStorage to simulate
    const invoices = JSON.parse(localStorage.getItem('invoices') || '[]');
    invoiceCount.textContent = invoices.length;
}

// Function to check if invoice number already exists
function isInvoiceNumberExists(invoiceNumber, excludeIndex = -1) {
    const invoices = JSON.parse(localStorage.getItem('invoices') || '[]');
    return invoices.some((invoice, index) => 
        invoice.invoiceNumber === invoiceNumber && index !== excludeIndex
    );
}

function saveInvoiceToDB() {
    const invoiceNumber = document.getElementById('invoiceNumber').value;
    
    // Check for duplicate invoice number (only for new invoices, not when editing)
    if (currentEditingIndex === -1 && isInvoiceNumberExists(invoiceNumber)) {
        showAlert('Error: Invoice number already exists! Please use a different invoice number.', 'error');
        return;
    }

    const invoiceData = {
        invoiceNumber: invoiceNumber,
        invoiceDate: document.getElementById('invoiceDate').value,
        seller: {
            name: document.getElementById('sellerName').value,
            address: document.getElementById('sellerAddress').value,
            gstin: document.getElementById('sellerGST').value,
            pan: document.getElementById('sellerPAN').value
        },
        buyer: {
            name: document.getElementById('buyerName').value,
            address: document.getElementById('buyerAddress').value,
            gstin: document.getElementById('buyerGST').value,
            isd: document.getElementById('buyerISD').value
        },
        items: Array.from(itemsTable.querySelectorAll('tbody tr')).map(row => ({
            description: row.querySelector('.item-desc').value,
            hsn: row.querySelector('.item-hsn').value,
            quantity: row.querySelector('.item-qty').value,
            advance: row.querySelector('.item-advance').value,
            amount: row.querySelector('.item-amount').value
        })),
        taxes: {
            cgstRate: document.getElementById('cgstRate').value,
            sgstRate: document.getElementById('sgstRate').value
        },
        bank: {
            name: document.getElementById('bankName').value,
            accountNumber: document.getElementById('accountNumber').value,
            ifsc: document.getElementById('ifscCode').value,
            branchAddress: document.getElementById('branchAddress').value,
            swiftCode: document.getElementById('swiftCode').value,
            branchCode: document.getElementById('branchCode').value
        },
        totals: calculateTotals(),
        createdAt: new Date().toISOString()
    };

    // In a real application, this would save to MongoDB
    // For this demo, we'll use localStorage to simulate
    const invoices = JSON.parse(localStorage.getItem('invoices') || '[]');
    
    if (currentEditingIndex === -1) {
        // New invoice
        invoices.push(invoiceData);
        showAlert('Invoice saved successfully!', 'success');
        lastAction.textContent = 'Saved new invoice to database';
    } else {
        // Editing existing invoice
        invoices[currentEditingIndex] = invoiceData;
        showAlert('Invoice updated successfully!', 'success');
        lastAction.textContent = 'Updated existing invoice';
    }
    
    localStorage.setItem('invoices', JSON.stringify(invoices));

    updateInvoiceCount();
    
    // Reset editing index after save
    currentEditingIndex = -1;
}

function loadInvoices() {
    // In a real application, this would query the database
    // For this demo, we'll use localStorage to simulate
    const invoices = JSON.parse(localStorage.getItem('invoices') || '[]');

    if (invoices.length === 0) {
        invoiceList.innerHTML = '<p>No invoices found.</p>';
        return;
    }

    invoiceList.innerHTML = invoices.map((invoice, index) => `
                <div class="invoice-item">
                    <div class="invoice-item-info">
                        <h3>Invoice #${invoice.invoiceNumber}</h3>
                        <p>Date: ${invoice.invoiceDate} | Amount: ₹ ${invoice.totals.grandTotal.toLocaleString('en-IN')}</p>
                        <p>From: ${invoice.seller.name} | To: ${invoice.buyer.name}</p>
                    </div>
                    <div class="invoice-item-actions">
                        <button class="btn" onclick="viewInvoice(${index})">View</button>
                        <button class="btn" onclick="editInvoice(${index})">Edit</button>
                        <button class="btn btn-danger" onclick="deleteInvoice(${index})">Delete</button>
                    </div>
                </div>
            `).join('');
}


function viewInvoice(index) {
    const invoices = JSON.parse(localStorage.getItem('invoices') || '[]');
    const invoice = invoices[index];

    // Populate the form with invoice data
    document.getElementById('invoiceNumber').value = invoice.invoiceNumber;
    document.getElementById('invoiceDate').value = invoice.invoiceDate;
    document.getElementById('sellerName').value = invoice.seller.name;
    document.getElementById('sellerAddress').value = invoice.seller.address;
    document.getElementById('sellerGST').value = invoice.seller.gstin;
    document.getElementById('sellerPAN').value = invoice.seller.pan;
    document.getElementById('buyerName').value = invoice.buyer.name;
    document.getElementById('buyerAddress').value = invoice.buyer.address;
    document.getElementById('buyerGST').value = invoice.buyer.gstin;
    document.getElementById('buyerISD').value = invoice.buyer.isd;
    document.getElementById('cgstRate').value = invoice.taxes.cgstRate;
    document.getElementById('sgstRate').value = invoice.taxes.sgstRate;
    document.getElementById('bankName').value = invoice.bank.name;
    document.getElementById('accountNumber').value = invoice.bank.accountNumber;
    document.getElementById('ifscCode').value = invoice.bank.ifsc;
    document.getElementById('branchAddress').value = invoice.bank.branchAddress;
    document.getElementById('swiftCode').value = invoice.bank.swiftCode;
    document.getElementById('branchCode').value = invoice.bank.branchCode;

    // Clear existing items and add the ones from the invoice
    const tbody = itemsTable.querySelector('tbody');
    tbody.innerHTML = '';

    invoice.items.forEach(item => {
        const newRow = document.createElement('tr');
        newRow.innerHTML = `
                    <td><input type="text" class="form-control item-desc" value="${item.description}" required readonly></td>
                    <td><input type="text" class="form-control item-hsn" value="${item.hsn}" required readonly></td>
                    <td><input type="number" class="form-control item-qty" value="${item.quantity}" required readonly></td>
                    <td><input type="number" class="form-control item-advance" value="${item.advance}" required readonly></td>
                    <td><input type="number" class="form-control item-amount" value="${item.amount}" required readonly></td>
                    <td><button type="button" class="btn btn-danger remove-item" disabled>Remove</button></td>
                `;
        tbody.appendChild(newRow);
    });

    // Set editing index to -1 for view mode
    currentEditingIndex = -1;

    // Disable all form fields for viewing
    disableFormFields(true);

    // Show the form
    invoiceFormSection.classList.remove('hidden');
    invoicePreviewSection.classList.add('hidden');
    invoiceListSection.classList.add('hidden');
    
    // Hide action buttons and show a back button
    document.getElementById('previewInvoiceBtn').style.display = 'none';
    document.getElementById('saveToDBBtn').style.display = 'none';
    
    showAlert('Invoice loaded for viewing (Read-only mode)', 'success');
    lastAction.textContent = 'Viewing stored invoice';
}

function editInvoice(index) {
    const invoices = JSON.parse(localStorage.getItem('invoices') || '[]');
    const invoice = invoices[index];

    // Populate the form with invoice data
    document.getElementById('invoiceNumber').value = invoice.invoiceNumber;
    document.getElementById('invoiceDate').value = invoice.invoiceDate;
    document.getElementById('sellerName').value = invoice.seller.name;
    document.getElementById('sellerAddress').value = invoice.seller.address;
    document.getElementById('sellerGST').value = invoice.seller.gstin;
    document.getElementById('sellerPAN').value = invoice.seller.pan;
    document.getElementById('buyerName').value = invoice.buyer.name;
    document.getElementById('buyerAddress').value = invoice.buyer.address;
    document.getElementById('buyerGST').value = invoice.buyer.gstin;
    document.getElementById('buyerISD').value = invoice.buyer.isd;
    document.getElementById('cgstRate').value = invoice.taxes.cgstRate;
    document.getElementById('sgstRate').value = invoice.taxes.sgstRate;
    document.getElementById('bankName').value = invoice.bank.name;
    document.getElementById('accountNumber').value = invoice.bank.accountNumber;
    document.getElementById('ifscCode').value = invoice.bank.ifsc;
    document.getElementById('branchAddress').value = invoice.bank.branchAddress;
    document.getElementById('swiftCode').value = invoice.bank.swiftCode;
    document.getElementById('branchCode').value = invoice.bank.branchCode;

    // Clear existing items and add the ones from the invoice
    const tbody = itemsTable.querySelector('tbody');
    tbody.innerHTML = '';

    invoice.items.forEach(item => {
        const newRow = document.createElement('tr');
        newRow.innerHTML = `
                    <td><input type="text" class="form-control item-desc" value="${item.description}" required></td>
                    <td><input type="text" class="form-control item-hsn" value="${item.hsn}" required></td>
                    <td><input type="number" class="form-control item-qty" value="${item.quantity}" required></td>
                    <td><input type="number" class="form-control item-advance" value="${item.advance}" required></td>
                    <td><input type="number" class="form-control item-amount" value="${item.amount}" required></td>
                    <td><button type="button" class="btn btn-danger remove-item">Remove</button></td>
                `;
        tbody.appendChild(newRow);

        // Add event listener to the remove button
        newRow.querySelector('.remove-item').addEventListener('click', function () {
            const row = this.closest('tr');
            const tbody = row.parentNode;
            // Only remove if there's more than one row
            if (tbody.querySelectorAll('tr').length > 1) {
                tbody.removeChild(row);
            }
        });
    });

    // Set current editing index
    currentEditingIndex = index;

    // Enable all form fields for editing
    disableFormFields(false);

    // Show the form with all action buttons
    invoiceFormSection.classList.remove('hidden');
    invoicePreviewSection.classList.add('hidden');
    invoiceListSection.classList.add('hidden');
    
    // Show action buttons
    document.getElementById('previewInvoiceBtn').style.display = 'inline-block';
    document.getElementById('saveToDBBtn').style.display = 'inline-block';
    
    showAlert('Invoice loaded for editing', 'success');
    lastAction.textContent = 'Editing stored invoice';
}

// New function to enable/disable form fields
function disableFormFields(disabled) {
    const fieldsToDisable = [
        'buyerName', 'buyerAddress', 'buyerGST', 'buyerISD',
        'cgstRate', 'sgstRate', 'bankName', 'accountNumber',
        'ifscCode', 'branchAddress', 'swiftCode', 'branchCode'
    ];

    fieldsToDisable.forEach(fieldId => {
        const field = document.getElementById(fieldId);
        if (field) {
            field.readOnly = disabled;
        }
    });

    // Handle item inputs
    const itemInputs = document.querySelectorAll('.item-desc, .item-hsn, .item-qty, .item-advance, .item-amount');
    itemInputs.forEach(input => {
        input.readOnly = disabled;
    });

    // Handle remove buttons
    const removeButtons = document.querySelectorAll('.remove-item');
    removeButtons.forEach(button => {
        button.disabled = disabled;
    });

    // Handle add item button
    document.getElementById('addItemBtn').disabled = disabled;
    
    // Handle invoice number and date (always readonly when viewing/editing existing)
    document.getElementById('invoiceNumber').readOnly = true;
    document.getElementById('invoiceDate').readOnly = disabled;
}

// Modified showInvoiceForm function to enable fields for new invoices
function showInvoiceForm() {
    clearBuyerInfo(); // Clear buyer info when showing form
    invoiceFormSection.classList.remove('hidden');
    invoicePreviewSection.classList.add('hidden');
    invoiceListSection.classList.add('hidden');
    
    // Enable all fields for new invoice
    disableFormFields(false);
    
    // Show action buttons for new invoice
    document.getElementById('previewInvoiceBtn').style.display = 'inline-block';
    document.getElementById('saveToDBBtn').style.display = 'inline-block';
    
    lastAction.textContent = 'Creating new invoice';
}

function deleteInvoice(index) {
    if (confirm('Are you sure you want to delete this invoice?')) {
        const invoices = JSON.parse(localStorage.getItem('invoices') || '[]');
        invoices.splice(index, 1);
        localStorage.setItem('invoices', JSON.stringify(invoices));

        loadInvoices();
        updateInvoiceCount();
        showAlert('Invoice deleted successfully', 'success');
        lastAction.textContent = 'Deleted invoice';
        
        // Reset editing index if the deleted invoice was being edited
        if (currentEditingIndex === index) {
            currentEditingIndex = -1;
        }
    }
}

function downloadPDF() {
    const element = document.getElementById('invoicePreview');

    html2canvas(element, {
        scale: 2,
        useCORS: true,
        logging: false
    }).then(canvas => {
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF('p', 'mm', 'a4');
        const imgWidth = 210;
        const pageHeight = 295;
        const imgHeight = canvas.height * imgWidth / canvas.width;
        let heightLeft = imgHeight;
        let position = 0;

        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;

        while (heightLeft >= 0) {
            position = heightLeft - imgHeight;
            pdf.addPage();
            pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
            heightLeft -= pageHeight;
        }

        pdf.save(`invoice_${document.getElementById('invoiceNumber').value}.pdf`);
        showAlert('PDF downloaded successfully!', 'success');
        lastAction.textContent = 'Downloaded invoice as PDF';
    });
}

function printCurrentInvoice() {
    if (invoicePreviewSection.classList.contains('hidden')) {
        showAlert('Please preview the invoice first before printing', 'error');
        return;
    }

    // Get current date and time
    const now = new Date();
    const printDate = now.toLocaleDateString();
    const printTime = now.toLocaleTimeString();

    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
        <html>
            <head>
                <title>Invoice ${document.getElementById('invoiceNumber').value}</title>
                <style>
                    body { 
                        font-family: Arial, sans-serif; 
                        margin: 0; 
                        padding: 20px;
                        -webkit-print-color-adjust: exact !important;
                        color-adjust: exact !important;
                        print-color-adjust: exact !important;
                        position: relative;
                    }
                    .print-timestamp {
                        position: fixed;
                        top: 10px;
                        left: 10px;
                        font-size: 12px;
                        color: #666;
                        background-color: white;
                        padding: 5px 10px;
                        border: 1px solid #ddd;
                        border-radius: 4px;
                        z-index: 1000;
                    }
                    .invoice-container { 
                        max-width: 800px; 
                        margin: 0 auto; 
                        margin-top: 30px;
                    }
                    /* Force background colors to print */
                    .sky-blue-bg {
                        background-color: #bae6f7ff !important;
                        -webkit-print-color-adjust: exact !important;
                        color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }
                    .header-bg {
                        background-color: #bae6f7ff !important;
                        -webkit-print-color-adjust: exact !important;
                        color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }
                    table { 
                        border-collapse: collapse; 
                        width: 100%; 
                        margin: 0;
                    }
                    th, td { 
                        border: 1px solid #000; 
                        padding: 8px 10px; 
                    }
                    th {
                        background-color: #bae6f7ff !important;
                        -webkit-print-color-adjust: exact !important;
                        color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }
                    @media print {
                        body { 
                            margin: 0; 
                            padding: 0;
                        }
                        .print-timestamp {
                            position: fixed;
                            top: 10px;
                            left: 10px;
                            font-size: 12px;
                            color: #666;
                            background-color: white !important;
                            padding: 5px 10px;
                            border: 1px solid #ddd;
                            border-radius: 4px;
                            z-index: 1000;
                            -webkit-print-color-adjust: exact !important;
                            color-adjust: exact !important;
                            print-color-adjust: exact !important;
                        }
                        .invoice-container {
                            padding: 0;
                            margin-top: 40px;
                        }
                        .no-print { 
                            display: none; 
                        }
                        /* Ensure backgrounds print */
                        * {
                            -webkit-print-color-adjust: exact !important;
                            color-adjust: exact !important;
                            print-color-adjust: exact !important;
                        }
                    }
                </style>
            </head>
            <body>
                <!-- Print timestamp - top left corner -->
                <div class="print-timestamp">
                    Printed on: ${printDate} at ${printTime}
                </div>
                
                <div class="invoice-container">
                    ${invoicePreview.innerHTML}
                </div>
                <div class="no-print" style="margin-top: 20px; text-align: center;">
                    <button onclick="window.print()" style="padding: 10px 20px; font-size: 16px; margin: 5px;">Print</button>
                    <button onclick="window.close()" style="padding: 10px 20px; font-size: 16px; margin: 5px;">Close</button>
                </div>
                <script>
                    // Auto-print after window loads
                    window.onload = function() {
                        setTimeout(function() {
                            window.print();
                        }, 500);
                    };
                </script>
            </body>
        </html>
    `);
    printWindow.document.close();
    lastAction.textContent = 'Opened invoice for printing';
}