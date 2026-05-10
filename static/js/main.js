// Mobile Menu
const mobileBtn = document.getElementById('mobile-menu-btn');
const mobileCloseBtn = document.getElementById('mobile-menu-close');
const mobileMenu = document.getElementById('mobile-menu');

if(mobileBtn) {
    mobileBtn.addEventListener('click', () => mobileMenu.classList.remove('hidden'));
    mobileCloseBtn.addEventListener('click', () => mobileMenu.classList.add('hidden'));
}

// Toast Notification
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    const bgColor = type === 'success' ? 'bg-green-600' : 'bg-red-600';
    const icon = type === 'success' ? 'fa-circle-check' : 'fa-circle-xmark';
    
    toast.className = `${bgColor} text-white px-4 py-3 rounded shadow-lg flex items-center transition-opacity duration-300 opacity-0`;
    toast.innerHTML = `<i class="fa-solid ${icon} mr-2"></i> ${message}`;
    
    container.appendChild(toast);
    
    // Animate in
    setTimeout(() => toast.classList.remove('opacity-0'), 10);
    
    // Animate out
    setTimeout(() => {
        toast.classList.add('opacity-0');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Copy URL
function copyUrl(elementId) {
    const el = document.getElementById(elementId);
    el.select();
    document.execCommand('copy');
    showToast('คัดลอก URL แล้ว');
}

// --- Series Page Logic ---

function switchTab(tabId) {
    // Hide all contents
    document.getElementById('content-create').classList.add('hidden');
    document.getElementById('content-upload').classList.add('hidden');
    document.getElementById('content-edit').classList.add('hidden');
    
    // Reset tab styles
    ['create', 'upload', 'edit'].forEach(id => {
        const btn = document.getElementById(`tab-${id}`);
        btn.className = "px-4 py-2 border-b-2 border-transparent text-gray-400 hover:text-gray-200 font-medium whitespace-nowrap";
    });
    
    // Show selected
    document.getElementById(`content-${tabId}`).classList.remove('hidden');
    const selectedBtn = document.getElementById(`tab-${tabId}`);
    selectedBtn.className = "px-4 py-2 border-b-2 border-blue-500 text-blue-500 font-medium whitespace-nowrap";

    if(tabId === 'edit' || tabId === 'upload') {
        loadFolders();
    }
}

let allFolders = [];

async function loadFolders() {
    try {
        const res = await fetch('/api/folders');
        if(!res.ok) throw new Error(await res.text());
        allFolders = await res.json();
        renderFolderOptions();
        renderFoldersTable(allFolders);
    } catch(e) {
        if(e.message.includes('API')) showToast(e.message, 'error');
        console.error(e);
    }
}

function renderFolderOptions() {
    const select = document.getElementById('select-folder-upload');
    if(!select) return;
    select.innerHTML = '<option value="">-- กรุณาเลือก --</option>';
    allFolders.forEach(f => {
        select.innerHTML += `<option value="${f}">${f}</option>`;
    });
}

function filterFolders(type) {
    const query = document.getElementById(`search-folder-${type}`).value.toLowerCase();
    if(type === 'upload') {
        const select = document.getElementById('select-folder-upload');
        select.innerHTML = '<option value="">-- กรุณาเลือก --</option>';
        allFolders.filter(f => f.toLowerCase().includes(query)).forEach(f => {
            select.innerHTML += `<option value="${f}">${f}</option>`;
        });
    }
}

function filterFoldersList() {
    const query = document.getElementById('search-folder-edit').value.toLowerCase();
    const filtered = allFolders.filter(f => f.toLowerCase().includes(query));
    renderFoldersTable(filtered);
}

function renderFoldersTable(folders) {
    const tbody = document.getElementById('folders-table-body');
    if(!tbody) return;
    tbody.innerHTML = '';
    if(folders.length === 0) {
        tbody.innerHTML = '<tr><td colspan="2" class="py-4 text-center text-gray-500">ไม่พบข้อมูล</td></tr>';
        return;
    }
    folders.forEach(f => {
        tbody.innerHTML += `
            <tr class="border-b border-dark-border hover:bg-gray-800 transition-colors">
                <td class="py-3 px-4 cursor-pointer text-blue-400 hover:underline" onclick="viewSubfolders('${f}')">${f}</td>
                <td class="py-3 px-4 text-right">
                    <button onclick="openRenameModal('${f}')" class="text-blue-500 hover:text-blue-400 mr-3" title="แก้ไขชื่อ"><i class="fa-solid fa-pen"></i></button>
                    <button onclick="deleteFolder('${f}')" class="text-red-500 hover:text-red-400" title="ลบ"><i class="fa-solid fa-trash"></i></button>
                </td>
            </tr>
        `;
    });
}

async function createFolder() {
    const name = document.getElementById('create-folder-name').value.trim();
    if(!name) { showToast('กรุณาป้อนชื่อโฟลเดอร์', 'error'); return; }
    
    try {
        const res = await fetch('/api/folders', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({name})
        });
        const data = await res.json();
        if(res.ok) {
            showToast(data.message);
            document.getElementById('create-folder-name').value = '';
            loadFolders();
        } else {
            showToast(data.error || 'เกิดข้อผิดพลาด', 'error');
        }
    } catch(e) {
        showToast('เชื่อมต่อเซิร์ฟเวอร์ล้มเหลว', 'error');
    }
}

async function deleteFolder(name) {
    if(!confirm(`ยืนยันการลบโฟลเดอร์ "${name}" และข้อมูลทั้งหมดที่อยู่ข้างใน?`)) return;
    try {
        const res = await fetch(`/api/folders/${name}`, { method: 'DELETE' });
        const data = await res.json();
        if(res.ok) {
            showToast(data.message);
            loadFolders();
        } else showToast(data.error, 'error');
    } catch(e) { showToast('Error', 'error'); }
}

// Rename Modal
function openRenameModal(oldName) {
    document.getElementById('rename-old-name').value = oldName;
    document.getElementById('rename-new-name').value = oldName;
    document.getElementById('rename-modal').classList.remove('hidden');
}
function closeRenameModal() {
    document.getElementById('rename-modal').classList.add('hidden');
}
async function submitRename() {
    const oldName = document.getElementById('rename-old-name').value;
    const newName = document.getElementById('rename-new-name').value.trim();
    if(!newName || oldName === newName) { closeRenameModal(); return; }
    
    try {
        const res = await fetch(`/api/folders/${oldName}`, {
            method: 'PUT',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({new_name: newName})
        });
        const data = await res.json();
        if(res.ok) {
            showToast(data.message);
            closeRenameModal();
            loadFolders();
        } else showToast(data.error, 'error');
    } catch(e) { showToast('Error', 'error'); }
}

// Subfolders
async function viewSubfolders(folderName) {
    document.getElementById('view-main-folders').classList.add('hidden');
    document.getElementById('view-subfolders').classList.remove('hidden');
    document.getElementById('current-folder-name').innerText = folderName;
    
    const tbody = document.getElementById('subfolders-table-body');
    tbody.innerHTML = '<tr><td colspan="3" class="py-4 text-center">กำลังโหลด...</td></tr>';
    
    try {
        const res = await fetch(`/api/folders/${folderName}/subfolders`);
        const subfolders = await res.json();
        tbody.innerHTML = '';
        if(subfolders.length === 0) {
            tbody.innerHTML = '<tr><td colspan="3" class="py-4 text-center text-gray-500">ไม่มีข้อมูล</td></tr>';
            return;
        }
        subfolders.forEach(s => {
            const rowId = `sub-${Math.random().toString(36).substr(2, 9)}`;
            tbody.innerHTML += `
                <tr class="border-b border-dark-border hover:bg-gray-800">
                    <td class="py-3 px-4"><i class="fa-regular fa-folder-open mr-2 text-yellow-500"></i> ${s.name}</td>
                    <td class="py-3 px-4 text-center">
                        <input type="text" id="${rowId}" value="${s.playlist_url}" class="input-dark text-xs p-1 h-8 w-full" readonly>
                    </td>
                    <td class="py-3 px-4 text-right">
                        <button onclick="copyUrl('${rowId}')" class="btn-secondary py-1 px-2 text-xs mr-2"><i class="fa-regular fa-copy"></i></button>
                        <button onclick="deleteSubfolder('${folderName}', '${s.name}')" class="btn-danger py-1 px-2 text-xs"><i class="fa-solid fa-trash"></i></button>
                    </td>
                </tr>
            `;
        });
    } catch(e) {
        tbody.innerHTML = '<tr><td colspan="3" class="py-4 text-center text-red-500">โหลดข้อมูลล้มเหลว</td></tr>';
    }
}

function showMainFolders() {
    document.getElementById('view-subfolders').classList.add('hidden');
    document.getElementById('view-main-folders').classList.remove('hidden');
    loadFolders();
}

async function deleteSubfolder(parentName, subName) {
    if(!confirm(`ยืนยันการลบโฟลเดอร์ "${subName}" ?`)) return;
    try {
        const res = await fetch(`/api/folders/${parentName}/subfolders/${subName}`, { method: 'DELETE' });
        if(res.ok) {
            showToast('ลบสำเร็จ');
            viewSubfolders(parentName);
        } else showToast('ลบไม่สำเร็จ', 'error');
    } catch(e) { showToast('Error', 'error'); }
}

// Upload Folder (.m3u8) Logic
async function uploadFolder() {
    const targetFolder = document.getElementById('select-folder-upload').value;
    const fileInput = document.getElementById('folder-input');
    
    if(!targetFolder) { showToast('กรุณาเลือกโฟลเดอร์หลักเป้าหมาย', 'error'); return; }
    if(!fileInput.files.length) { showToast('กรุณาเลือกโฟลเดอร์จากเครื่อง', 'error'); return; }

    const files = Array.from(fileInput.files);
    let topLevelFolderName = "";
    if (files.length > 0) {
        const parts = files[0].webkitRelativePath.split('/');
        topLevelFolderName = parts[0];
    }

    const totalSize = files.reduce((sum, f) => sum + f.size, 0);
    let uploadedSize = 0;

    const progressContainer = document.getElementById('upload-progress-container');
    const progressBar = document.getElementById('upload-progress-bar');
    const progressText = document.getElementById('upload-percentage');
    const resultDiv = document.getElementById('upload-result');
    const resultUrl = document.getElementById('result-url');
    const statusText = document.getElementById('upload-status-text');
    const btn = document.getElementById('btn-upload');

    progressContainer.classList.remove('hidden');
    resultDiv.classList.add('hidden');
    btn.disabled = true;
    btn.classList.add('opacity-50', 'cursor-not-allowed');

    // Upload files sequentially to manage progress and avoid overwhelming
    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const formData = new FormData();
        formData.append('target_folder', targetFolder);
        formData.append('path', file.webkitRelativePath);
        formData.append('file', file);

        statusText.innerText = `กำลังอัพโหลด: ${file.name} (${i+1}/${files.length})`;

        try {
            const res = await fetch('/api/upload/series', {
                method: 'POST',
                body: formData
            });
            if(!res.ok) throw new Error('Upload failed');
            
            uploadedSize += file.size;
            let percent = totalSize === 0 ? 100 : Math.round((uploadedSize / totalSize) * 100);
            if(percent > 100) percent = 100;
            progressBar.style.width = percent + '%';
            progressText.innerText = percent + '%';
            
        } catch(e) {
            showToast(`อัพโหลด ${file.name} ล้มเหลว`, 'error');
            console.error(e);
        }
    }

    // Finished
    statusText.innerText = 'อัพโหลดเสร็จสมบูรณ์';
    btn.disabled = false;
    btn.classList.remove('opacity-50', 'cursor-not-allowed');
    fileInput.value = '';
    
    // Attempt to construct public URL assuming config structure and standard .m3u8 name
    try {
        const resConf = await fetch('/settings', { headers: { 'Accept': 'application/json' } });
        // Can't directly fetch settings if it doesn't return JSON on GET, so we can fetch folders to get the playlist link
        const resSub = await fetch(`/api/folders/${targetFolder}/subfolders`);
        const subs = await resSub.json();
        const uploadedSub = subs.find(s => s.name === topLevelFolderName);
        if(uploadedSub) {
            resultUrl.value = uploadedSub.playlist_url;
        } else {
            // fallback generic url construction
            const configRes = await fetch('/api/folders').catch(()=>null); // just to check api
            // Wait, we can't reliably get the public_url without an API endpoint. Let's add it to the page if needed, or guess.
            // Actually, `window.location.host` is not it. We just show the subfolders view to let user copy.
            resultUrl.value = "กรุณาไปที่แท็บ จัดการ เพื่อคัดลอก URL";
        }
    } catch(e) {}
    
    resultDiv.classList.remove('hidden');
    showToast('อัพโหลดโฟลเดอร์เสร็จสิ้น');
}

// Upload Image Logic
async function uploadImage() {
    const fileInput = document.getElementById('image-input');
    if(!fileInput.files.length) return;
    
    const file = fileInput.files[0];
    const formData = new FormData();
    formData.append('file', file);

    const progressContainer = document.getElementById('img-upload-progress-container');
    const progressBar = document.getElementById('img-upload-progress-bar');
    const progressText = document.getElementById('img-upload-percentage');
    const resultDiv = document.getElementById('img-upload-result');
    const resultUrl = document.getElementById('img-result-url');
    const btn = document.getElementById('btn-upload-img');

    progressContainer.classList.remove('hidden');
    resultDiv.classList.add('hidden');
    btn.disabled = true;
    btn.classList.add('opacity-50');

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/upload/image', true);

    xhr.upload.onprogress = function(e) {
        if (e.lengthComputable) {
            const percentComplete = Math.round((e.loaded / e.total) * 100);
            progressBar.style.width = percentComplete + '%';
            progressText.innerText = percentComplete + '%';
        }
    };

    xhr.onload = function() {
        btn.disabled = false;
        btn.classList.remove('opacity-50');
        if (xhr.status === 200) {
            const res = JSON.parse(xhr.responseText);
            if(res.success) {
                resultUrl.value = res.url;
                resultDiv.classList.remove('hidden');
                showToast('อัพโหลดรูปภาพสำเร็จ');
            } else {
                showToast(res.error, 'error');
            }
        } else {
            showToast('อัพโหลดล้มเหลว', 'error');
        }
    };

    xhr.onerror = function() {
        btn.disabled = false;
        btn.classList.remove('opacity-50');
        showToast('เครือข่ายมีปัญหา', 'error');
    };

    xhr.send(formData);
}

// Settings Logic
async function saveSettings(e) {
    e.preventDefault();
    const data = {
        endpoint_url: document.getElementById('endpoint_url').value,
        access_key: document.getElementById('access_key').value,
        secret_key: document.getElementById('secret_key').value,
        bucket_name: document.getElementById('bucket_name').value,
        public_url: document.getElementById('public_url').value
    };
    
    try {
        const res = await fetch('/settings', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(data)
        });
        const result = await res.json();
        if(res.ok) {
            showToast(result.message);
        } else {
            showToast('Failed to save', 'error');
        }
    } catch(err) {
        showToast('Error saving settings', 'error');
    }
}