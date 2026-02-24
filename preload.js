const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
    // --- AUTHENTICATION ---
    login: (credentials) => ipcRenderer.invoke('login-attempt', credentials),

    // --- CADET MANAGEMENT ---
    getCadets: () => ipcRenderer.invoke('get-cadets'),
    addCadet: (cadetData) => ipcRenderer.invoke('add-cadet', cadetData),
    searchCadets: (query) => ipcRenderer.invoke('search-cadets', query),
    updateCadet: (cadetData) => ipcRenderer.invoke('update-cadet', cadetData),

    // --- USER/ACCOUNT MANAGEMENT (NEW) ---
    getUsers: () => ipcRenderer.invoke('get-users'),
    addUser: (userData) => ipcRenderer.invoke('add-user', userData),
    updateUser: (userData) => ipcRenderer.invoke('update-user', userData),
    deleteUser: (userId) => ipcRenderer.invoke('delete-user', userId)
});