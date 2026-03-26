const SUPABASE_URL = 'https://rcloahwtsmjebdzhxjpt.supabase.co';
const SUPABASE_KEY = 'sb_publishable_V19-WmLGNBHY0tzWP53qsA_jf40BRCu';
const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
let allOrdersData = [];

async function loadOrders() {
    // PERBAIKAN: Hanya tampilkan status Masuk dan Proses. 
    // Sembunyikan Selesai dan Ditolak dari antrean.
    const { data, error } = await _supabase
        .from('orders')
        .select('*')
        .in('status', ['Masuk', 'Proses']) 
        .order('created_at', { ascending: false });
        
    if (error) { console.error(error); return; }
    allOrdersData = data;
    renderOrders();
}

function renderOrders() {
    const container = document.getElementById('orderList');
    container.innerHTML = '';
    if (allOrdersData.length === 0) {
        container.innerHTML = '<p style="text-align:center">Tidak ada pesanan aktif.</p>';
        return;
    }
    allOrdersData.forEach(order => {
        const card = document.createElement('div');
        card.className = 'order-card';
        const time = new Date(order.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
        
        let itemsHtml = '';
        order.items.forEach(item => {
            itemsHtml += '<div class="item-row"><span>' + item.nama + '</span><span>x' + item.qty + '</span></div>';
        });

        let buttonsHtml = '';
        if (order.status === 'Masuk') {
            // Tombol Tolak sekarang memanggil fungsi tolakPesanan
            buttonsHtml = '<button class="btn-action btn-process" onclick="prosesPesanan(' + order.id + ')">Konfirmasi</button><button class="btn-action btn-reject" onclick="tolakPesanan(' + order.id + ')">Tolak/Hapus</button><button class="btn-action btn-print" onclick="printNota(' + order.id + ')">Cetak Nota</button>';
        } else if (order.status === 'Proses') {
            buttonsHtml = '<button class="btn-action btn-done" onclick="tandaiSelesai(' + order.id + ')">Selesai</button><button class="btn-action btn-print" onclick="printNota(' + order.id + ')">Cetak Nota</button>';
        }

        let statusClass = 'status-masuk';
        if (order.status === 'Proses') statusClass = 'status-proses';

        card.innerHTML = '<div class="order-header"><div class="order-table">Meja ' + order.meja + '</div><div><span class="order-time">' + time + '</span><span class="status-badge ' + statusClass + '">' + order.status + '</span></div></div><div class="order-items">' + itemsHtml + '</div><div class="order-total">Total: Rp ' + order.total_harga.toLocaleString('id-ID') + '</div>' + (order.catatan ? '<div class="note-box">Catatan: ' + order.catatan + '</div>' : '') + '<div>' + buttonsHtml + '</div>';
        container.appendChild(card);
    });
}

// Fungsi untuk Konfirmasi (Masuk -> Proses)
async function prosesPesanan(id) {
    await _supabase.from('orders').update({ status: 'Proses' }).eq('id', id);
    loadOrders();
}

// Fungsi untuk Selesai (Proses -> Selesai) -> Masuk Laporan
async function tandaiSelesai(id) {
    await _supabase.from('orders').update({ status: 'Selesai' }).eq('id', id);
    loadOrders();
}

// FUNGSI BARU: Untuk Tolak (Masuk -> Ditolak) -> TIDAK Masuk Laporan
async function tolakPesanan(id) {
    if(confirm("Yakin ingin menolak pesanan ini? Pesanan akan dihapus dari antrean dan tidak masuk laporan.")) {
        await _supabase.from('orders').update({ status: 'Ditolak' }).eq('id', id);
        loadOrders();
    }
}

function printNota(id) {
    var order = allOrdersData.find(function(o) { return o.id === id; });
    if (!order) return;
    var date = new Date(order.created_at).toLocaleString('id-ID');
    var win = window.open('', '', 'height=600,width=400');
    
    win.document.write('<html><head><title>Nota</title>');
    win.document.write('<style>body{font-family:Courier New;font-size:12px;width:280px;margin:0 auto}h2{text-align:center}hr{border-top:1px dashed #000}.item{display:flex;justify-content:space-between}.total{font-weight:bold;text-align:right}</style>');
    win.document.write('</head><body>');
    win.document.write('<h2>WARUNG NUSANTARA</h2>');
    win.document.write('<p style="text-align:center">Jl. Kuliner No. 12</p><hr>');
    win.document.write('<p>Tanggal: ' + date + '</p>');
    win.document.write('<p>Meja: ' + order.meja + '</p><hr>');
    
    order.items.forEach(function(item) {
        var subtotal = item.harga * item.qty;
        win.document.write('<div class="item"><span>' + item.nama + ' x' + item.qty + '</span><span>Rp ' + subtotal.toLocaleString('id-ID') + '</span></div>');
    });
    
    if (order.catatan) { win.document.write('<p>Catatan: ' + order.catatan + '</p>'); }
    
    win.document.write('<hr><div class="total">TOTAL: Rp ' + order.total_harga.toLocaleString('id-ID') + '</div><hr>');
    win.document.write('<p style="text-align:center">Terima Kasih</p>');
    win.document.write('</body></html>');
    
    win.document.close();
    win.focus();
    win.print();
}

_supabase.channel('public:orders_changes').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, loadOrders).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders' }, loadOrders).subscribe();

window.onload = loadOrders;