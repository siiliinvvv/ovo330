/* ============================================================
   ovoii · GitHub 数据存储（Gist 备份 / 恢复 + JSON 导入导出）
   依赖：dbManager / showAlert / showConfirm / setActivePage / pako
   ============================================================ */

const OVOII_GH_TOKEN_KEY = 'ovoii_github_token';
const OVOII_GH_GIST_KEY = 'ovoii_github_gist_id';
const OVOII_GH_FILE = 'ovoii-data.json.gz.base64';

// 数据存储分组：折叠 / 展开
function toggleDataStorageGroup() {
    const group = document.getElementById('dataStorageGroup');
    if (!group) return;
    group.classList.toggle('collapsed');
}

function githubStatus(text) {
    const el = document.getElementById('githubStorageStatus');
    if (el) el.textContent = '状态：' + text;
}

// 打开 GitHub 存储页并回填配置
function openGithubStorage() {
    const tokenInput = document.getElementById('githubTokenInput');
    const gistInput = document.getElementById('githubGistIdInput');
    if (tokenInput) tokenInput.value = localStorage.getItem(OVOII_GH_TOKEN_KEY) || '';
    if (gistInput) gistInput.value = localStorage.getItem(OVOII_GH_GIST_KEY) || '';
    githubStatus('就绪');
    setActivePage('githubStorageScreen');
}

function saveGithubStorageConfig() {
    const tokenInput = document.getElementById('githubTokenInput');
    const gistInput = document.getElementById('githubGistIdInput');
    const token = (tokenInput && tokenInput.value || '').trim();
    const gist = (gistInput && gistInput.value || '').trim();
    if (token) localStorage.setItem(OVOII_GH_TOKEN_KEY, token);
    else localStorage.removeItem(OVOII_GH_TOKEN_KEY);
    if (gist) localStorage.setItem(OVOII_GH_GIST_KEY, gist);
    else localStorage.removeItem(OVOII_GH_GIST_KEY);
    showAlert('GitHub 配置已保存到本机。');
}

// 读取全部数据，构建与 exportData 一致的完整导出对象
async function buildOvoiiFullExport() {
    const [
        loadedFriends, loadedChatHistories, loadedDiaries, loadedWorldBooks,
        loadedWorldBookFolders, loadedFavorites, loadedMoments, loadedPlaylist,
        loadedAppSettings, loadedApiSettings, loadedCustomEmojis, loadedMemories,
        loadedOpeningStatements, loadedWritingStyles, loadedSkits, loadedXhsPosts,
        loadedXhsRules, loadedXhsLikes, loadedBubblePresets, loadedInterfacePresets, loadedApiPresets
    ] = await Promise.all([
        dbManager.getAll('friends'), dbManager.getAll('chatHistories'), dbManager.getAll('diaries'),
        dbManager.getAll('worldBooks'), dbManager.getAll('worldBookFolders'), dbManager.getAll('favorites'),
        dbManager.getAll('moments'), dbManager.getAll('playlist'), dbManager.get('appSettings', 'settings'),
        dbManager.get('apiSettings', 'settings'), dbManager.getAll('customEmojis'),
        dbManager.getAll('memories'), dbManager.getAll('openingStatements'), dbManager.getAll('writingStyles'),
        dbManager.getAll('skits'), dbManager.getAll('xhsPosts'), dbManager.getAll('xhsRules'),
        dbManager.getAll('xhsLikes'), dbManager.getAll('bubbleCssPresets'), dbManager.getAll('interfaceCssPresets'),
        dbManager.getAll('apiPresets')
    ]);
    const chatHistoriesObject = {};
    (loadedChatHistories || []).forEach(record => { chatHistoriesObject[record.friendId] = record.messages; });
    return {
        qqData: {
            ...(loadedAppSettings || {}),
            friends: loadedFriends,
            chatHistories: chatHistoriesObject,
            diaries: loadedDiaries,
            worldBooks: loadedWorldBooks,
            worldBookFolders: loadedWorldBookFolders,
            favorites: loadedFavorites,
            moments: loadedMoments,
            playlist: loadedPlaylist,
            customEmojis: loadedCustomEmojis,
            memories: loadedMemories,
            openingStatements: loadedOpeningStatements,
            writingStyles: loadedWritingStyles,
            skits: loadedSkits,
            xhsPosts: loadedXhsPosts,
            xhsRules: loadedXhsRules,
            xhsLikes: loadedXhsLikes,
            bubbleCssPresets: loadedBubblePresets,
            interfaceCssPresets: loadedInterfacePresets,
            apiPresets: loadedApiPresets
        },
        apiSettings: loadedApiSettings
    };
}

function ovoiiBytesToBase64(bytes) {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
}

function ovoiiBase64ToBytes(b64) {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
}

// 备份到 GitHub Gist
async function githubBackup() {
    const token = (document.getElementById('githubTokenInput')?.value || '').trim() || localStorage.getItem(OVOII_GH_TOKEN_KEY) || '';
    const gistId = (document.getElementById('githubGistIdInput')?.value || '').trim() || localStorage.getItem(OVOII_GH_GIST_KEY) || '';
    if (!token) { showAlert('请先填写并保存 GitHub Token。'); return; }

    try {
        githubStatus('正在读取本地数据…');
        const fullExport = await buildOvoiiFullExport();
        const jsonString = JSON.stringify(fullExport);
        githubStatus('正在压缩数据…');
        if (!ovoiiEnsurePako()) return;
        const compressed = pako.gzip(jsonString);
        const content = ovoiiBytesToBase64(compressed);

        githubStatus(gistId ? '正在更新 Gist…' : '正在创建 Gist…');
        const body = {
            description: 'OVOii data backup - ' + new Date().toISOString().slice(0, 10),
            public: false,
            files: { [OVOII_GH_FILE]: { content } }
        };
        const url = gistId ? 'https://api.github.com/gists/' + encodeURIComponent(gistId) : 'https://api.github.com/gists';
        const response = await fetch(url, {
            method: gistId ? 'PATCH' : 'POST',
            headers: {
                'Authorization': 'token ' + token,
                'Accept': 'application/vnd.github+json',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(body)
        });
        if (!response.ok) {
            let msg = response.status + ' ' + response.statusText;
            try { const err = await response.json(); if (err.message) msg = err.message; } catch (e) {}
            throw new Error(msg);
        }
        const result = await response.json();
        const newId = result.id || gistId;
        if (newId) {
            localStorage.setItem(OVOII_GH_GIST_KEY, newId);
            const gistInput = document.getElementById('githubGistIdInput');
            if (gistInput) gistInput.value = newId;
        }
        githubStatus('备份成功' + (result.html_url ? '：' + result.html_url : ''));
        showAlert('数据已备份到 GitHub Gist！' + (newId ? '\nGist ID：' + newId : ''));
    } catch (e) {
        console.error('GitHub backup failed:', e);
        githubStatus('备份失败：' + e.message);
        showAlert('GitHub 备份失败：' + e.message);
    }
}

// 从 GitHub Gist 恢复数据
async function githubRestore() {
    const token = (document.getElementById('githubTokenInput')?.value || '').trim() || localStorage.getItem(OVOII_GH_TOKEN_KEY) || '';
    const gistId = (document.getElementById('githubGistIdInput')?.value || '').trim() || localStorage.getItem(OVOII_GH_GIST_KEY) || '';
    if (!token) { showAlert('请先填写并保存 GitHub Token。'); return; }
    if (!gistId) { showAlert('请先填写 Gist ID（备份后会自动回填）。'); return; }

    showConfirm('从 GitHub 恢复会覆盖当前全部数据，确定继续吗？', async (confirmed) => {
        if (!confirmed) return;
        try {
            githubStatus('正在从 GitHub 下载…');
            const response = await fetch('https://api.github.com/gists/' + encodeURIComponent(gistId), {
                headers: { 'Authorization': 'token ' + token, 'Accept': 'application/vnd.github+json' }
            });
            if (!response.ok) {
                let msg = response.status + ' ' + response.statusText;
                try { const err = await response.json(); if (err.message) msg = err.message; } catch (e) {}
                throw new Error(msg);
            }
            const gist = await response.json();
            const file = gist.files && (gist.files[OVOII_GH_FILE] || gist.files[Object.keys(gist.files)[0]]);
            if (!file || !file.content) throw new Error('Gist 中未找到备份文件。');
            githubStatus('正在解压并校验…');
            const bytes = ovoiiBase64ToBytes(file.content.replace(/\s/g, ''));
            if (!ovoiiEnsurePako()) return;
            const decompressed = pako.ungzip(bytes);
            const imported = typeof ovoiiMigrateLegacyKeys === 'function'
                ? ovoiiMigrateLegacyKeys(JSON.parse(new TextDecoder().decode(decompressed)))
                : JSON.parse(new TextDecoder().decode(decompressed));
            await applyOvoiiImportedData(imported);
            githubStatus('恢复成功，即将刷新…');
            showAlert('GitHub 数据恢复成功！页面即将刷新。');
            setTimeout(() => window.location.reload(), 1500);
        } catch (e) {
            console.error('GitHub restore failed:', e);
            githubStatus('恢复失败：' + e.message);
            showAlert('GitHub 恢复失败：' + e.message);
        }
    });
}

// 应用完整导入对象（与现有 importData 的全局恢复逻辑一致）
async function applyOvoiiImportedData(rawImportedData) {
    const importedData = typeof ovoiiMigrateLegacyKeys === 'function'
        ? ovoiiMigrateLegacyKeys(rawImportedData)
        : rawImportedData;
    if (!importedData || (!importedData.qqData && !importedData.dataType)) {
        throw new Error('文件格式不正确。');
    }
    await Promise.all(dbManager.stores.map(store => dbManager.clear(store)));
    const data = importedData.qqData || importedData;
    const writes = [];
    (data.friends || []).forEach(item => writes.push(dbManager.set('friends', item)));
    Object.entries(data.chatHistories || {}).forEach(([friendId, messages]) => {
        writes.push(dbManager.set('chatHistories', { friendId, messages }));
    });
    const map = {
        diaries: 'diaries', worldBooks: 'worldBooks', worldBookFolders: 'worldBookFolders',
        favorites: 'favorites', moments: 'moments', playlist: 'playlist', customEmojis: 'customEmojis',
        memories: 'memories', openingStatements: 'openingStatements', writingStyles: 'writingStyles',
        skits: 'skits', xhsPosts: 'xhsPosts', xhsRules: 'xhsRules', xhsLikes: 'xhsLikes',
        bubbleCssPresets: 'bubbleCssPresets', interfaceCssPresets: 'interfaceCssPresets', apiPresets: 'apiPresets'
    };
    Object.entries(map).forEach(([key, store]) => {
        (data[key] || []).forEach(item => writes.push(dbManager.set(store, item)));
    });
    const appSettings = { ...data, id: 'settings' };
    const keysToDelete = ['friends', 'chatHistories', 'diaries', 'worldBooks', 'worldBookFolders', 'favorites',
        'moments', 'playlist', 'customEmojis', 'offlineCssPresets', 'memories', 'openingStatements',
        'writingStyles', 'skits', 'xhsPosts', 'xhsRules', 'xhsLikes', 'bubbleCssPresets',
        'interfaceCssPresets', 'apiPresets'];
    keysToDelete.forEach(key => delete appSettings[key]);
    writes.push(dbManager.set('appSettings', appSettings));
    if (importedData.apiSettings) {
        writes.push(dbManager.set('apiSettings', { ...importedData.apiSettings, id: 'settings' }));
    }
    await Promise.all(writes);
}

