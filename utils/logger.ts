export const logAction = async (user: string, message: string) => {
    const LOGS_DB_URL_KEY = 'Logs_DB_cloud_url_v1';
    const DEFAULT_LOGS_URL = 'https://script.google.com/macros/s/AKfycbykR6UlfjVMjIB7vW4F_cGfb1qtcwtb5Ne0jzMDxRJXXLiJKOtQ4F2CtU4zMrOgbGvV/exec';
    const logsDbUrl = localStorage.getItem(LOGS_DB_URL_KEY) || DEFAULT_LOGS_URL;
    
    if (!logsDbUrl) return;

    try {
        await fetch(logsDbUrl, {
            method: 'POST',
            mode: 'no-cors',
            redirect: 'follow',
            headers: { 'Content-Type': 'text/plain' },
            body: JSON.stringify({ action: 'add_log', user: user || 'System', message: message })
        });
    } catch(e) {
        // Silently ignore
    }
};
