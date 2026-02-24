const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

// === AUTO-RELOAD SETUP (Dev only) ===
try {
  require('electron-reload')(__dirname, {
    electron: path.join(__dirname, 'node_modules', '.bin', 'electron')
  });
} catch (_) {}

// === DATA STORAGE SETUP ===
// Uses a local 'data' folder inside your project
const dataPath = path.join(__dirname, 'data');
if (!fs.existsSync(dataPath)) {
    fs.mkdirSync(dataPath, { recursive: true });
}

function readData(filename, defaultData = []) {
    const filePath = path.join(dataPath, filename);
    if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, JSON.stringify(defaultData, null, 2));
        return defaultData;
    }
    return JSON.parse(fs.readFileSync(filePath));
}

function writeData(filename, data) {
    const filePath = path.join(dataPath, filename);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

// Create Default Admin User
const users = readData('users.json', []);
if (users.length === 0) {
    users.push({ 
        id: 1, 
        username: 'admin', 
        password: '123', 
        full_name: 'System Administrator' 
    });
    writeData('users.json', users);
}

// === WINDOW SETUP ===
let mainWindow;
function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1280,
        height: 800,
        autoHideMenuBar: true,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false
        }
    });
    mainWindow.setMenu(null); 
    mainWindow.loadFile(path.join(__dirname, 'pages', 'index.html'));
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});

// === APP LOGIC HANDLERS ===

// 1. Login Logic
ipcMain.handle('login-attempt', async (event, { username, password }) => {
    const users = readData('users.json');
    const user = users.find(u => u.username === username && u.password === password);
    if (user) return { success: true, user: user };
    return { success: false, message: 'Invalid credentials' };
});

// 2. Get All Cadets
ipcMain.handle('get-cadets', async () => {
    return readData('cadets.json', []);
});

// 3. Add New Cadet
ipcMain.handle('add-cadet', async (event, formData) => {
    const cadets = readData('cadets.json', []);
    
    // Check for duplicate AFPSN to prevent errors
    const exists = cadets.find(c => c.afpsn === formData.afpsn);
    if (exists) {
        // Optional: Return error if duplicate found
        // return { success: false, message: 'Duplicate AFPSN' };
    }

    const newRecord = {
        // Table: cadets
        id: Date.now(), 
        student_id: formData.student_id || null,
        afpsn: formData.afpsn,
        rank: formData.rank || 'CDT',
        brsvc: formData.brsvc || 'PA',
        platoon: formData.platoon || null,
        status: formData.status || 'Active',
        created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),

        // Table: personal_details
        first_name: formData.first_name,
        last_name: formData.last_name,
        middle_name: formData.middle_name || null,
        maiden_middle_name: formData.maiden_middle_name || null,
        maiden_last_name: formData.maiden_last_name || null,
        
        // Education Data
        school_graduated: formData.school_graduated || null,

        date_of_birth: formData.date_of_birth || null,
        place_of_birth: formData.place_of_birth || null,
        gender: formData.gender || null,
        religion: formData.religion || null,
        blood_type: formData.blood_type || null,
        height_cms: formData.height_cms || null,
        weight_kg: formData.weight_kg || null,
        philhealth_no: formData.philhealth_no || null,
        father_name: formData.father_name || null,
        mother_name: formData.mother_name || null,

        // Table: contact_info
        home_address: formData.home_address || null,
        emergency_name: formData.emergency_name || null,
        emergency_phone: formData.emergency_phone || null
    };
    
    cadets.push(newRecord);
    writeData('cadets.json', cadets);
    return { success: true };
});

// 4. Search Cadets
ipcMain.handle('search-cadets', async (event, query) => {
    const cadets = readData('cadets.json', []);
    const lowerQuery = query.toLowerCase();
    
    return cadets.filter(c => 
        (c.last_name && c.last_name.toLowerCase().includes(lowerQuery)) || 
        (c.first_name && c.first_name.toLowerCase().includes(lowerQuery)) ||
        (c.afpsn && c.afpsn.includes(query)) ||
        (c.school_graduated && c.school_graduated.toLowerCase().includes(lowerQuery))
    );
});

// 5. Update Cadet (NEW FUNCTION)
ipcMain.handle('update-cadet', async (event, updatedData) => {
    const cadets = readData('cadets.json', []);
    const index = cadets.findIndex(c => c.id === updatedData.id);
    
    if (index !== -1) {
        // Merge the old data with the new data (keeps created_at, adds new fields)
        cadets[index] = { ...cadets[index], ...updatedData };
        writeData('cadets.json', cadets);
        return { success: true };
    }
    return { success: false, message: 'Cadet not found' };
});

// --- USER MANAGEMENT HANDLERS ---

// 6. Get Users
ipcMain.handle('get-users', async () => {
    return readData('users.json', []);
});

// 7. Add User
ipcMain.handle('add-user', async (event, userData) => {
    const users = readData('users.json', []);
    if(users.find(u => u.username === userData.username)) {
        return { success: false, message: 'Username already exists' };
    }
    userData.id = Date.now();
    users.push(userData);
    writeData('users.json', users);
    return { success: true };
});

// 8. Update User
ipcMain.handle('update-user', async (event, userData) => {
    const users = readData('users.json', []);
    const index = users.findIndex(u => u.id === userData.id);
    if(index !== -1) {
        // Merge updates (only update password if provided)
        users[index] = { ...users[index], ...userData };
        writeData('users.json', users);
        return { success: true };
    }
    return { success: false };
});

// 9. Delete User
ipcMain.handle('delete-user', async (event, id) => {
    let users = readData('users.json', []);
    // Prevent deleting the main admin if id is 1
    if (id === 1) return { success: false, message: 'Cannot delete main admin' };
    
    users = users.filter(u => u.id !== id);
    writeData('users.json', users);
    return { success: true };
});