// ============================================================================
// S.N.A.X. ARCADE: SAUCE RUSH (EL RETO DE LAS SALSAS)
// Motor de 4 Carriles de Ritmo y Reflejos con Curva de Dificultad Progresiva
// y Escala Oficial de Premios S.N.A.X. (3,000 / 6,000 / 9,500 / 22,000 PTS)
// ============================================================================

const DEFAULT_SHEETS_WEBAPP_URL = "https://script.google.com/macros/s/AKfycbwtUV4ZDm617CRn8hqZl3O5FdnscT18QPWp0XvnJTgywMiYu2d8-21H4Xmw1CHUwzg/exec";

function getSheetsWebAppUrl() {
    return localStorage.getItem('snax_sheets_url') || DEFAULT_SHEETS_WEBAPP_URL;
}

// --- Web Audio API Synthesizer ---
let soundEnabled = true;
let audioCtx = null;
let bgmInterval = null;
let bgmStep = 0;

const LANE_FREQS = [261.63, 329.63, 392.00, 523.25];

const BGM_BASS = [
    130.81, 0, 130.81, 164.81,
    174.61, 0, 196.00, 164.81,
    130.81, 0, 130.81, 196.00,
    146.83, 164.81, 196.00, 0
];

function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

function startBGM() {
    stopBGM();
    if (!soundEnabled) return;
    initAudio();
    bgmStep = 0;
    bgmInterval = setInterval(() => {
        if (!soundEnabled || gameState !== 'PLAYING' || !audioCtx) return;
        const now = audioCtx.currentTime;
        const bassFreq = BGM_BASS[bgmStep % BGM_BASS.length];
        if (bassFreq > 0) {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(bassFreq, now);
            gain.gain.setValueAtTime(0.045, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(now);
            osc.stop(now + 0.14);
        }
        bgmStep++;
    }, 160);
}

function stopBGM() {
    if (bgmInterval) {
        clearInterval(bgmInterval);
        bgmInterval = null;
    }
}

function playLaneHitSound(laneIndex, isPerfect) {
    if (!soundEnabled) return;
    initAudio();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    const baseFreq = LANE_FREQS[laneIndex] || 392.00;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = laneIndex === 0 ? 'sawtooth' : (laneIndex === 3 ? 'triangle' : 'square');
    osc.frequency.setValueAtTime(baseFreq, now);
    if (isPerfect) {
        osc.frequency.setValueAtTime(baseFreq * 1.5, now + 0.055);
    }

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.005, now + 0.14);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
}

function playSystemSound(type) {
    if (!soundEnabled) return;
    initAudio();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'hurt') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(165, now);
        osc.frequency.linearRampToValueAtTime(42, now + 0.26);
        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.26);
        osc.start(now);
        osc.stop(now + 0.26);
    } else if (type === 'empty_tap') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(120, now);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.005, now + 0.06);
        osc.start(now);
        osc.stop(now + 0.06);
    } else if (type === 'reward') {
        osc.type = 'square';
        const notes = [523.25, 659.25, 783.99, 1046.50, 783.99, 1046.50];
        const times = [0, 0.08, 0.16, 0.24, 0.34, 0.42];
        notes.forEach((f, idx) => osc.frequency.setValueAtTime(f, now + times[idx]));
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.60);
        osc.start(now);
        osc.stop(now + 0.60);
    } else if (type === 'gameover') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.setValueAtTime(185, now + 0.18);
        osc.frequency.linearRampToValueAtTime(65, now + 0.62);
        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.62);
        osc.start(now);
        osc.stop(now + 0.62);
    } else if (type === 'bonus') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.setValueAtTime(880, now + 0.08);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.22);
    }
}

// --- Matrices Pixel Art 16x16 ---
const PALETTE = {
    '.': null,
    'K': '#09090b',
    'W': '#ffffff',
    'R': '#ef4444',
    'D': '#991b1b',
    'O': '#f97316',
    'M': '#c2410c',
    'Y': '#facc15',
    'B': '#ca8a04',
    'G': '#4ade80',
    'E': '#15803d',
    'I': '#38bdf8',
    'A': '#bae6fd',
    'S': '#cbd5e1'
};

const SPRITES = {
    bottle_atomic: [
        "......KKKK......",
        ".....KWWWWK.....",
        ".....KSSSSK.....",
        "....KKKKKKKK....",
        "...KRRRRRRRRK...",
        "..KRRWWRRRRRDK..",
        "..KRRWRRRRRRDK..",
        "..KRRRRRRRRDDK..",
        "..KRRYYYYYRDDK..",
        "..KRYYYYYYRDDK..",
        "..KRRYYYYYRDDK..",
        "..KRRRRRRRRDDK..",
        "..KRRRRRRRADDK..",
        "...KRRRRRRDDK...",
        "....KKKKKKKK....",
        "................"
    ],
    bottle_mango: [
        "......KKKK......",
        ".....KWWWWK.....",
        ".....KSSSSK.....",
        "....KKKKKKKK....",
        "...KOOOOOOOOK...",
        "..KOOWWOOOOOMK..",
        "..KOOWOOOOOOMK..",
        "..KOOOOOOOOMMK..",
        "..KOOYYYYYOMMK..",
        "..KOYYYYYYOMMK..",
        "..KOOYYYYYOMMK..",
        "..KOOOOOOOOMMK..",
        "..KOOOOOOOOMMK..",
        "...KOOOOOOMMK...",
        "....KKKKKKKK....",
        "................"
    ],
    bottle_buffalo: [
        "......KKKK......",
        ".....KWWWWK.....",
        ".....KSSSSK.....",
        "....KKKKKKKK....",
        "...KYYYYYYYYK...",
        "..KYYWWYYYYYBK..",
        "..KYYWYYYYYYBK..",
        "..KYYYYYYYYBBK..",
        "..KYYRRRRRYBBK..",
        "..KYRRRRRRYBBK..",
        "..KYYRRRRRYBBK..",
        "..KYYYYYYYYBBK..",
        "..KYYYYYYYYBBK..",
        "...KYYYYYYBBK...",
        "....KKKKKKKK....",
        "................"
    ],
    bottle_pimienta: [
        "......KKKK......",
        ".....KWWWWK.....",
        ".....KSSSSK.....",
        "....KKKKKKKK....",
        "...KGGGGGGGGK...",
        "..KGGWWGGGGGEK..",
        "..KGGWGGGGGGEK..",
        "..KGGGGGGGGEEK..",
        "..KGGYYYYYGEEK..",
        "..KGYYYYYYGEEK..",
        "..KGGYYYYYGEEK..",
        "..KGGGGGGGGEEK..",
        "..KGGGGGGGGEEK..",
        "...KGGGGGGEEK...",
        "....KKKKKKKK....",
        "................"
    ],
    ice_hazard: [
        ".......KK.......",
        ".....KKWWKK.....",
        "...KKWWWWWWKK...",
        ".KKWWAAAAAAWWKK.",
        "KWWAAAWWWWAAAWWK",
        "KAAWWAAAAAAWWAAK",
        "KIAKKWWWWWWKKAIK",
        "KIIAAKKKKKKAAIIK",
        "KIIAAAKAAKAAAIIK",
        "KIIWAAKAAKAAIIIK",
        "KIIIWAKAAKAIIIIK",
        ".KKIIAKAAKAIIKK.",
        "...KKIKAAKIKK...",
        ".....KKKKKK.....",
        "................",
        "................"
    ],
    heart: [
        ".KKK...KKK..",
        "KRRRK.KRRRK.",
        "KRWWRKRRRRRK",
        "KRWRRRRRRRRK",
        "KRRRRRRRRRRK",
        ".KRRRRRRRRK.",
        "..KRRRRRRK..",
        "...KRRRRK...",
        "....KRRK....",
        ".....KK....."
    ]
};

function drawPixelMatrix(targetCtx, matrix, x, y, pixelSize) {
    for (let row = 0; row < matrix.length; row++) {
        const line = matrix[row];
        for (let col = 0; col < line.length; col++) {
            const ch = line[col];
            const color = PALETTE[ch];
            if (color) {
                targetCtx.fillStyle = color;
                targetCtx.fillRect(
                    Math.floor(x + col * pixelSize),
                    Math.floor(y + row * pixelSize),
                    Math.ceil(pixelSize),
                    Math.ceil(pixelSize)
                );
            }
        }
    }
}

// --- Configuración de los 4 Carriles de Salsas ---
const LANES = [
    {
        index: 0,
        name: 'ATOMIC',
        keyHint: 'A',
        color: '#ef4444',
        glow: 'rgba(239, 68, 68, 0.35)',
        sprite: 'bottle_atomic',
        desc: 'Extra picante • +15 / +30 pts'
    },
    {
        index: 1,
        name: 'MANGO HAB.',
        keyHint: 'S',
        color: '#f97316',
        glow: 'rgba(249, 115, 22, 0.35)',
        sprite: 'bottle_mango',
        desc: 'Dulce y brava • +15 / +30 pts'
    },
    {
        index: 2,
        name: 'BUFFALO',
        keyHint: 'D',
        color: '#facc15',
        glow: 'rgba(250, 204, 21, 0.35)',
        sprite: 'bottle_buffalo',
        desc: 'Clásica S.N.A.X. • +15 / +30 pts'
    },
    {
        index: 3,
        name: 'PIM. LIMÓN',
        keyHint: 'F',
        color: '#4ade80',
        glow: 'rgba(74, 222, 128, 0.35)',
        sprite: 'bottle_pimienta',
        desc: 'Cítrica crujiente • +15 / +30 pts'
    }
];

// --- Referencias DOM ---
const gameHud = document.getElementById('game-hud');
const gamePlayZone = document.getElementById('game-play-zone');
const lanePadBar = document.getElementById('lane-pad-bar');

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreValEl = document.getElementById('score-val');
const streakValEl = document.getElementById('streak-val');
const livesContainerEl = document.getElementById('lives-container');
const comboBadgeEl = document.getElementById('combo-badge');
const hudPlayerTagEl = document.getElementById('hud-player-tag');
const paceBadgeEl = document.getElementById('pace-badge');

const startScreen = document.getElementById('start-screen');
const pauseScreen = document.getElementById('pause-screen');
const gameOverScreen = document.getElementById('gameover-screen');

const loginBox = document.getElementById('login-box');
const lockedPlayerBanner = document.getElementById('locked-player-banner');
const lockedPlayerDisplay = document.getElementById('locked-player-display');
const playerNameInput = document.getElementById('player-name-input');
const loginErrorMsg = document.getElementById('login-error-msg');
const sheetsStatusPill = document.getElementById('sheets-status-pill');

const startBtn = document.getElementById('start-btn');
const pauseBtn = document.getElementById('pause-btn');
const resumeBtn = document.getElementById('resume-btn');
const pauseRestartBtn = document.getElementById('pause-restart-btn');
const pauseSoundBtn = document.getElementById('pause-sound-btn');
const exitMenuBtn = document.getElementById('exit-menu-btn');
const restartBtn = document.getElementById('restart-btn');
const gameOverMenuBtn = document.getElementById('gameover-menu-btn');
const soundToggleBtn = document.getElementById('sound-toggle');

const startHighscoreEl = document.getElementById('start-highscore');
const finalPlayerNameEl = document.getElementById('final-player-name');
const finalScoreEl = document.getElementById('final-score');
const highscoreValEl = document.getElementById('highscore-val');
const finalRankProfileEl = document.getElementById('final-rank-profile');
const finalCommentEl = document.getElementById('final-comment');
const pausePaceSummaryEl = document.getElementById('pause-pace-summary');
const popupContainer = document.getElementById('popup-container');

const rewardToast = document.getElementById('reward-toast');
const rewardToastTitle = document.getElementById('reward-toast-title');
const rewardToastCode = document.getElementById('reward-toast-code');
const openRewardsBtn = document.getElementById('open-rewards-btn');
const closeRewardsBtn = document.getElementById('close-rewards-btn');
const rewardsModal = document.getElementById('rewards-modal');
const rewardsCatalogList = document.getElementById('rewards-catalog-list');

const openGuideBtn = document.getElementById('open-guide-btn');
const closeGuideBtn = document.getElementById('close-guide-btn');
const guideModal = document.getElementById('guide-modal');

const unlockedCouponBox = document.getElementById('unlocked-coupon-box');
const noCouponHint = document.getElementById('no-coupon-hint');
const couponTitleEl = document.getElementById('coupon-title');
const couponDescEl = document.getElementById('coupon-desc');
const couponCodeTextEl = document.getElementById('coupon-code-text');
const copyCouponBtn = document.getElementById('copy-coupon-btn');
const allUnlockedBadgesEl = document.getElementById('all-unlocked-badges');

// --- Estado del Juego ---
let gameState = 'START';
let animationFrameId = null;
let lastFrameTime = 0;

let score = 0;
let lives = 3;
let streak = 0;
let maxStreak = 0;
let notesSpawned = 0;
let notesHit = 0;
let iceSpawned = 0;
let iceDodged = 0;

let currentPlayerName = (localStorage.getItem('snax_player_name') || '').trim();
let highscore = parseInt(localStorage.getItem('snax_saucerush_highscore') || '0', 10);

let notes = [];
let particles = [];
let laneFlashTimers = [0, 0, 0, 0];
let spawnTimer = 0;

let difficultyMultiplier = 1.0;
let currentPaceLabel = 'INICIAL';
let previousPaceLabel = 'INICIAL';

// --- Escalado Gradual de Dificultad (De menos a más) ---
function updateDifficultyByScore() {
    if (score >= 18000) {
        // Nivel 5: Clímax extremo rumbo al Premio Mayor (22,000 pts)
        difficultyMultiplier = 1.98 + Math.min(0.32, (score - 18000) / 15000);
        currentPaceLabel = 'INFIERNO ATOMIC';
    } else if (score >= 9500) {
        // Nivel 4: Desafío avanzado (+3 piezas extra desbloqueadas)
        difficultyMultiplier = 1.68 + ((score - 9500) / 8500) * 0.30;
        currentPaceLabel = 'MODO CHEF PRO';
    } else if (score >= 6000) {
        // Nivel 3: Ritmo alto (Papas gratis desbloqueadas)
        difficultyMultiplier = 1.40 + ((score - 6000) / 3500) * 0.28;
        currentPaceLabel = 'COCINA EN LLAMAS';
    } else if (score >= 2500) {
        // Nivel 2: Sube el ritmo acercándose al primer cupón (3,000 pts)
        difficultyMultiplier = 1.18 + ((score - 2500) / 3500) * 0.22;
        currentPaceLabel = 'CALENTANDO';
    } else {
        // Nivel 1: Arranque cómodo y progresivo para agarrar racha
        difficultyMultiplier = 1.0 + (score / 2500) * 0.18;
        currentPaceLabel = 'INICIAL';
    }

    paceBadgeEl.textContent = `RITMO: ${currentPaceLabel}`;
    if (score >= 18000) {
        paceBadgeEl.className = 'pixel-font text-[7px] sm:text-[8px] bg-purple-700 text-yellow-300 px-1.5 py-0.5 rounded border border-yellow-300 animate-pulse shrink-0';
    } else if (score >= 9500) {
        paceBadgeEl.className = 'pixel-font text-[7px] sm:text-[8px] bg-red-600 text-white px-1.5 py-0.5 rounded border border-yellow-300 shrink-0';
    } else if (score >= 6000) {
        paceBadgeEl.className = 'pixel-font text-[7px] sm:text-[8px] bg-amber-500 text-black px-1.5 py-0.5 rounded border border-white shrink-0';
    } else if (score >= 2500) {
        paceBadgeEl.className = 'pixel-font text-[7px] sm:text-[8px] bg-sky-800 text-sky-200 px-1.5 py-0.5 rounded border border-sky-400 shrink-0';
    } else {
        paceBadgeEl.className = 'pixel-font text-[7px] sm:text-[8px] bg-zinc-800 text-gray-200 px-1.5 py-0.5 rounded border border-zinc-600 shrink-0';
    }

    if (currentPaceLabel !== previousPaceLabel && score > 0) {
        createPopup(`🔥 ${currentPaceLabel}`, canvas.width * 0.22, canvas.height * 0.35, '#facc15');
    }
    previousPaceLabel = currentPaceLabel;
}

// --- Pantallas & Login ---
function showLoginScreen() {
    startScreen.classList.remove('hidden');
    gameHud.classList.add('hidden');
    gamePlayZone.classList.add('hidden');
    lanePadBar.classList.add('hidden');
}

function showGameScreen() {
    startScreen.classList.add('hidden');
    gameHud.classList.remove('hidden');
    gamePlayZone.classList.remove('hidden');
    lanePadBar.classList.remove('hidden');
}

function syncPlayerLoginUI() {
    if (currentPlayerName) {
        loginBox.classList.add('hidden');
        playerNameInput.value = currentPlayerName;
        playerNameInput.disabled = true;
        lockedPlayerDisplay.textContent = currentPlayerName.toUpperCase();
        lockedPlayerBanner.classList.remove('hidden');
    } else {
        loginBox.classList.remove('hidden');
        playerNameInput.disabled = false;
        lockedPlayerBanner.classList.add('hidden');
    }
}
syncPlayerLoginUI();
showLoginScreen();
startHighscoreEl.textContent = highscore;

// --- Google Sheets ---
function syncSheetsStatusUI() {
    const url = getSheetsWebAppUrl();
    if (url && url.startsWith('http')) {
        sheetsStatusPill.textContent = 'CONECTADO';
        sheetsStatusPill.className = 'pixel-font px-2.5 py-1 rounded bg-[#07261d] border border-[#10b981] text-[#34d399] text-[8px] sm:text-[9px] tracking-wider';
    } else {
        sheetsStatusPill.textContent = 'MODO LOCAL';
        sheetsStatusPill.className = 'pixel-font px-2.5 py-1 rounded bg-zinc-900 border border-zinc-700 text-gray-400 text-[8px] sm:text-[9px] tracking-wider';
    }
}
syncSheetsStatusUI();

async function sendToGoogleSheets(payload) {
    const url = getSheetsWebAppUrl();
    if (!url || !url.startsWith('http')) return;
    try {
        await fetch(url, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload)
        });
    } catch (err) {
        console.warn('No se pudo enviar el registro a Google Sheets:', err);
    }
}

// --- Catálogo Oficial de Premios S.N.A.X. (Sincronizado con todos los arcades) ---
const REWARD_TIERS = [
    {
        id: 'disc10',
        points: 3000,
        title: '10% DE DESCUENTO',
        shortLabel: '10% OFF',
        code: 'SNAX10',
        desc: 'En tu próximo pedido de alitas o boneless'
    },
    {
        id: 'freefries',
        points: 6000,
        title: 'PAPAS FRANCESAS O GAJO GRATIS',
        shortLabel: 'PAPAS GRATIS',
        code: 'PAPAS8BIT',
        desc: 'Orden de papas francesas o gajo gratis en tu combo'
    },
    {
        id: 'extrapcs',
        points: 9500,
        title: '+3 PIEZAS EXTRA GRATIS',
        shortLabel: '+3 PIEZAS',
        code: '3EXTRAS',
        desc: '3 alitas o boneless extra gratis en tu orden'
    },
    {
        id: 'grandwings',
        points: 22000,
        title: '🔥 ORDEN DE ALITAS GRANDES GRATIS',
        shortLabel: 'ALITAS GRANDES',
        code: 'ALITASGRATIS',
        desc: 'PREMIO MAYOR • Orden grande de alitas bañadas en tu salsa favorita',
        isGrandPrize: true
    }
];

let unlockedRewardsThisRun = [];
let rewardToastTimeout = null;

function buildRewardsCatalog() {
    rewardsCatalogList.innerHTML = '';
    REWARD_TIERS.forEach(tier => {
        const card = document.createElement('div');
        card.className = tier.isGrandPrize
            ? 'bg-gradient-to-r from-red-950 to-amber-950 border-2 border-yellow-400 rounded-lg p-2.5 flex items-center justify-between gap-2'
            : 'bg-gray-900 border border-amber-500/50 rounded-lg p-2.5 flex items-center justify-between gap-2';
        card.innerHTML = `
            <div>
                <div class="pixel-font text-[9px] text-amber-400">${tier.points.toLocaleString()} PTS</div>
                <div class="pixel-font text-[10px] sm:text-xs text-white mt-0.5">${tier.title}</div>
                <div class="text-xs text-gray-300 leading-tight mt-0.5">${tier.desc}</div>
            </div>
            <span class="pixel-font text-[9px] bg-black border border-yellow-400 text-yellow-400 px-2 py-1 rounded shrink-0">${tier.code}</span>
        `;
        rewardsCatalogList.appendChild(card);
    });
}
buildRewardsCatalog();

function showRewardToast(tier) {
    if (rewardToastTimeout) clearTimeout(rewardToastTimeout);
    rewardToastTitle.textContent = tier.title;
    rewardToastCode.textContent = tier.code;
    rewardToast.classList.remove('hidden');
    rewardToastTimeout = setTimeout(() => {
        rewardToast.classList.add('hidden');
    }, 3400);
}

function checkMilestoneRewards() {
    for (const tier of REWARD_TIERS) {
        if (score >= tier.points && !unlockedRewardsThisRun.some(r => r.id === tier.id)) {
            unlockedRewardsThisRun.push(tier);
            playSystemSound('reward');
            showRewardToast(tier);
            spawnParticles(canvas.width / 2, getTargetLineY(), ['#facc15', '#34d399', '#ef4444', '#ffffff'], 24);
        }
    }
}

// --- Guía de Salsas y Peligros ---
function buildSauceGuide() {
    const grid = document.getElementById('sauce-guide-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const entries = [
        ...LANES.map(l => ({ name: l.name, desc: l.desc, sprite: l.sprite, hazard: false })),
        { name: 'CUBO DE HIELO', desc: '¡NO LO TOQUES! Enfría las alitas (-1 Vida)', sprite: 'ice_hazard', hazard: true }
    ];

    entries.forEach(item => {
        const row = document.createElement('div');
        row.className = 'flex items-center space-x-2.5 bg-black/70 p-2 rounded border border-slate-800';

        const miniCanvas = document.createElement('canvas');
        miniCanvas.width = 32;
        miniCanvas.height = 32;
        miniCanvas.className = 'w-7 h-7 shrink-0';
        const mCtx = miniCanvas.getContext('2d');
        drawPixelMatrix(mCtx, SPRITES[item.sprite], 0, 0, 2);

        const info = document.createElement('div');
        info.className = 'leading-tight overflow-hidden';
        info.innerHTML = `
            <div class="text-xs font-bold truncate ${item.hazard ? 'text-sky-400' : 'text-white'}">${item.name}</div>
            <div class="text-[11px] ${item.hazard ? 'text-red-400 font-bold' : 'text-yellow-400'}">${item.desc}</div>
        `;
        row.appendChild(miniCanvas);
        row.appendChild(info);
        grid.appendChild(row);
    });
}
buildSauceGuide();

function renderLivesHUD() {
    livesContainerEl.innerHTML = '';
    for (let i = 0; i < Math.max(0, lives); i++) {
        const hCanvas = document.createElement('canvas');
        hCanvas.width = 24;
        hCanvas.height = 20;
        hCanvas.style.width = '16px';
        hCanvas.style.height = '14px';
        hCanvas.style.flexShrink = '0';
        hCanvas.style.display = 'block';
        const hCtx = hCanvas.getContext('2d');
        drawPixelMatrix(hCtx, SPRITES.heart, 0, 0, 2);
        livesContainerEl.appendChild(hCanvas);
    }
}

// --- Geometría del Canvas y Línea de Cocción ---
function resizeCanvas() {
    if (!canvas || !canvas.parentElement) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    canvas.width = Math.round(rect.width);
    canvas.height = Math.round(rect.height);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function getTargetLineY() {
    return Math.round(canvas.height * 0.84);
}

function getLaneWidth() {
    return canvas.width / 4;
}

function getNoteSize() {
    const laneW = getLaneWidth();
    return Math.round(Math.min(54, Math.max(36, laneW * 0.56)));
}

// --- Generación de Salsas y Hielos (Progresiva de menos a más) ---
function spawnParticles(x, y, colors, count = 12) {
    for (let i = 0; i < count; i++) {
        particles.push({
            x: x,
            y: y,
            vx: (Math.random() - 0.5) * 7.5,
            vy: (Math.random() - 0.7) * 6.5,
            size: Math.floor(Math.random() * 4) + 3,
            color: colors[Math.floor(Math.random() * colors.length)],
            life: 22 + Math.random() * 10
        });
    }
}

function createPopup(text, x, y, color = '#facc15') {
    const popup = document.createElement('div');
    popup.className = 'absolute pixel-font text-[9px] sm:text-xs font-bold pointer-events-none transition-all duration-700 ease-out whitespace-nowrap';
    popup.style.left = `${Math.max(4, Math.min(68, (x / canvas.width) * 100))}%`;
    popup.style.top = `${Math.max(8, Math.min(82, (y / canvas.height) * 100))}%`;
    popup.style.color = color;
    popup.style.textShadow = '2px 2px 0px #000';
    popup.textContent = text;
    popupContainer.appendChild(popup);

    requestAnimationFrame(() => {
        popup.style.transform = 'translateY(-30px)';
        popup.style.opacity = '0';
    });
    setTimeout(() => popup.remove(), 700);
}

function spawnWave() {
    const laneIndex = Math.floor(Math.random() * 4);

    // Probabilidad progresiva de hielo según el puntaje
    let hazardChance = 0.12;
    if (score >= 18000) hazardChance = 0.28;
    else if (score >= 9500) hazardChance = 0.24;
    else if (score >= 6000) hazardChance = 0.20;
    else if (score >= 2500) hazardChance = 0.16;

    const isHazard = Math.random() < hazardChance;

    const baseSpeed = 3.9;
    const speed = baseSpeed * difficultyMultiplier * (canvas.height / 420);
    const size = getNoteSize();

    notes.push({
        lane: laneIndex,
        y: -size,
        size: size,
        speed: speed,
        isHazard: isHazard
    });

    if (isHazard) iceSpawned++;
    else notesSpawned++;

    // Acordes dobles aparecen gradualmente a partir de 2,500 PTS
    let doubleChance = 0;
    if (score >= 18000) doubleChance = 0.62;
    else if (score >= 9500) doubleChance = 0.50;
    else if (score >= 6000) doubleChance = 0.36;
    else if (score >= 2500) doubleChance = 0.20;

    if (doubleChance > 0 && Math.random() < doubleChance) {
        const secondLane = (laneIndex + 1 + Math.floor(Math.random() * 3)) % 4;
        const secondIsHazard = !isHazard && Math.random() < 0.30;
        const staggerY = Math.random() < 0.55 ? 0 : -size * 0.65;

        notes.push({
            lane: secondLane,
            y: -size + staggerY,
            size: size,
            speed: speed,
            isHazard: secondIsHazard
        });

        if (secondIsHazard) iceSpawned++;
        else notesSpawned++;

        // Acordes triples únicamente en niveles altos (9,500+ PTS)
        const tripleChance = score >= 18000 ? 0.26 : (score >= 9500 ? 0.14 : 0);
        if (tripleChance > 0 && Math.random() < tripleChance) {
            const used = new Set([laneIndex, secondLane]);
            const remaining = [0, 1, 2, 3].filter(l => !used.has(l));
            const thirdLane = remaining[Math.floor(Math.random() * remaining.length)];

            notes.push({
                lane: thirdLane,
                y: -size,
                size: size,
                speed: speed,
                isHazard: false
            });
            notesSpawned++;
        }
    }
}

// --- Lógica de Golpeo de Carril ---
function triggerLane(laneIndex) {
    if (gameState !== 'PLAYING') return;

    laneFlashTimers[laneIndex] = 8;

    const btn = document.querySelector(`.lane-btn[data-lane="${laneIndex}"]`);
    if (btn) {
        btn.classList.add('is-pressed');
        setTimeout(() => btn.classList.remove('is-pressed'), 100);
    }

    const targetY = getTargetLineY();
    const laneCenterX = (laneIndex + 0.5) * getLaneWidth();

    let candidateIdx = -1;
    let minDistance = Infinity;

    for (let i = 0; i < notes.length; i++) {
        if (notes[i].lane !== laneIndex) continue;
        const noteCenterY = notes[i].y + notes[i].size / 2;
        const dist = Math.abs(noteCenterY - targetY);
        if (dist < minDistance) {
            minDistance = dist;
            candidateIdx = i;
        }
    }

    const hitWindow = Math.max(44, getNoteSize() * 1.06);

    if (candidateIdx !== -1 && minDistance <= hitWindow) {
        const hitNote = notes[candidateIdx];
        notes.splice(candidateIdx, 1);

        if (hitNote.isHazard) {
            lives--;
            streak = 0;
            comboBadgeEl.classList.add('hidden');
            playSystemSound('hurt');
            spawnParticles(laneCenterX, targetY, ['#38bdf8', '#ffffff', '#ef4444'], 16);
            createPopup('❄ ¡HIELO! -1 VIDA', laneCenterX - 45, targetY - 26, '#38bdf8');
            updateHUD();

            if (lives <= 0) {
                triggerGameOver();
            }
            return;
        }

        notesHit++;
        streak++;
        if (streak > maxStreak) maxStreak = streak;

        const isPerfect = minDistance <= hitWindow * 0.44;
        const multiplier = streak >= 10 ? 2 : 1;
        const basePts = isPerfect ? 30 : 15;
        const earned = basePts * multiplier;

        score += earned;
        playLaneHitSound(laneIndex, isPerfect);

        const laneColor = LANES[laneIndex].color;
        spawnParticles(laneCenterX, targetY, [laneColor, '#facc15', '#ffffff'], isPerfect ? 14 : 8);

        if (multiplier > 1) {
            comboBadgeEl.textContent = `RACHA x2`;
            comboBadgeEl.classList.remove('hidden');
        }

        const label = isPerfect ? `¡PERFECTO! +${earned}` : `¡BIEN! +${earned}`;
        createPopup(label, laneCenterX - 42, targetY - 24, isPerfect ? '#facc15' : '#4ade80');

        updateDifficultyByScore();
        checkMilestoneRewards();
        updateHUD();
    } else {
        playSystemSound('empty_tap');
        if (streak > 0) {
            streak = 0;
            comboBadgeEl.classList.add('hidden');
            updateHUD();
        }
    }
}

// --- Controles ---
const KEY_TO_LANE = {
    KeyA: 0, ArrowLeft: 0,
    KeyS: 1, ArrowDown: 1,
    KeyD: 2, ArrowUp: 2,
    KeyF: 3, ArrowRight: 3
};

window.addEventListener('keydown', (e) => {
    if (document.activeElement === playerNameInput) return;
    if (e.repeat) return;

    if (e.code in KEY_TO_LANE) {
        e.preventDefault();
        triggerLane(KEY_TO_LANE[e.code]);
        return;
    }

    if (e.code === 'KeyP' || e.code === 'Escape') {
        if (gameState === 'PLAYING') pauseGame();
        else if (gameState === 'PAUSED') resumeGame();
    }
});

document.querySelectorAll('.lane-btn').forEach(btn => {
    btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        const lane = parseInt(btn.getAttribute('data-lane'), 10);
        triggerLane(lane);
    });
});

canvas.addEventListener('pointerdown', (e) => {
    if (gameState !== 'PLAYING') return;
    const rect = canvas.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const laneIndex = Math.min(3, Math.max(0, Math.floor((relX / rect.width) * 4)));
    triggerLane(laneIndex);
});

// --- Bucle Principal ---
function updateGame(dt = 1) {
    if (gameState !== 'PLAYING') return;

    for (let i = 0; i < 4; i++) {
        if (laneFlashTimers[i] > 0) laneFlashTimers[i] = Math.max(0, laneFlashTimers[i] - dt);
    }

    spawnTimer += dt;
    const spawnInterval = Math.max(15, 42 / difficultyMultiplier);
    if (spawnTimer >= spawnInterval) {
        spawnWave();
        spawnTimer = 0;
    }

    const targetY = getTargetLineY();

    for (let i = notes.length - 1; i >= 0; i--) {
        const n = notes[i];
        n.y += n.speed * dt;

        if (n.y > canvas.height + 10) {
            if (n.isHazard) {
                iceDodged++;
            } else {
                lives--;
                streak = 0;
                comboBadgeEl.classList.add('hidden');
                playSystemSound('hurt');
                const laneCenterX = (n.lane + 0.5) * getLaneWidth();
                createPopup('¡SE PASÓ! -1 VIDA', laneCenterX - 42, targetY - 12, '#ef4444');
                updateHUD();

                if (lives <= 0) {
                    triggerGameOver();
                    return;
                }
            }
            notes.splice(i, 1);
        }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 0.25 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
    }
}

function renderGame() {
    if (canvas.width === 0 || canvas.height === 0) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const laneW = getLaneWidth();
    const targetY = getTargetLineY();

    for (let i = 0; i < 4; i++) {
        const x = i * laneW;
        const laneInfo = LANES[i];

        if (laneFlashTimers[i] > 0) {
            ctx.fillStyle = laneInfo.glow;
            ctx.fillRect(x, 0, laneW, canvas.height);
        }

        if (i > 0) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, canvas.height);
            ctx.stroke();
        }

        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.font = `bold ${Math.max(7, Math.round(laneW * 0.09))}px "Press Start 2P"`;
        ctx.textAlign = 'center';
        ctx.fillText(laneInfo.name, x + laneW / 2, 22);
    }

    const zoneH = Math.round(getNoteSize() * 1.06);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.10)';
    ctx.fillRect(0, targetY - zoneH / 2, canvas.width, zoneH);

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, targetY);
    ctx.lineTo(canvas.width, targetY);
    ctx.stroke();

    const receptorRadius = Math.round(getNoteSize() * 0.48);
    for (let i = 0; i < 4; i++) {
        const cx = (i + 0.5) * laneW;
        ctx.strokeStyle = LANES[i].color;
        ctx.lineWidth = laneFlashTimers[i] > 0 ? 4 : 2;
        ctx.strokeRect(
            cx - receptorRadius,
            targetY - receptorRadius,
            receptorRadius * 2,
            receptorRadius * 2
        );
    }

    for (const n of notes) {
        const cx = (n.lane + 0.5) * laneW - n.size / 2;
        const spriteKey = n.isHazard ? 'ice_hazard' : LANES[n.lane].sprite;
        const pixelScale = n.size / 16;
        drawPixelMatrix(ctx, SPRITES[spriteKey], cx, n.y, pixelScale);
    }

    for (const p of particles) {
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.floor(p.x), Math.floor(p.y), p.size, p.size);
    }
}

function gameLoop(timestamp) {
    if (gameState !== 'PLAYING') return;
    if (!lastFrameTime) lastFrameTime = timestamp;
    const elapsed = timestamp - lastFrameTime;
    lastFrameTime = timestamp;
    const dt = Math.min(2.5, Math.max(0.5, elapsed / 16.667));

    updateGame(dt);
    renderGame();
    animationFrameId = requestAnimationFrame(gameLoop);
}

function updateHUD() {
    scoreValEl.textContent = String(score).padStart(6, '0');
    streakValEl.textContent = streak;
    renderLivesHUD();
}

function syncSoundButtons() {
    soundToggleBtn.textContent = soundEnabled ? '🔊 AUDIO: ON' : '🔇 AUDIO: OFF';
    pauseSoundBtn.textContent = soundEnabled ? '🔊 SONIDO: ON' : '🔇 SONIDO: OFF';
}

// --- Transiciones de Estado ---
function startGame() {
    if (!currentPlayerName) {
        const typedName = playerNameInput.value.trim();
        if (!typedName) {
            loginErrorMsg.classList.remove('hidden');
            playerNameInput.focus();
            return;
        }
        currentPlayerName = typedName;
        localStorage.setItem('snax_player_name', currentPlayerName);
    }

    syncPlayerLoginUI();
    loginErrorMsg.classList.add('hidden');

    hudPlayerTagEl.textContent = currentPlayerName.toUpperCase();
    hudPlayerTagEl.classList.remove('hidden');

    initAudio();
    if (animationFrameId) cancelAnimationFrame(animationFrameId);

    score = 0;
    lives = 3;
    streak = 0;
    maxStreak = 0;
    notesSpawned = 0;
    notesHit = 0;
    iceSpawned = 0;
    iceDodged = 0;
    notes = [];
    particles = [];
    laneFlashTimers = [0, 0, 0, 0];
    spawnTimer = 24;
    unlockedRewardsThisRun = [];
    lastFrameTime = 0;
    previousPaceLabel = 'INICIAL';

    if (rewardToastTimeout) clearTimeout(rewardToastTimeout);
    rewardToast.classList.add('hidden');
    comboBadgeEl.classList.add('hidden');

    showGameScreen();

    rewardsModal.classList.add('hidden');
    rewardsModal.classList.remove('flex');
    guideModal.classList.add('hidden');
    guideModal.classList.remove('flex');
    pauseScreen.classList.add('hidden');
    pauseScreen.classList.remove('flex');
    gameOverScreen.classList.add('hidden');
    gameOverScreen.classList.remove('flex');
    pauseBtn.classList.remove('hidden');

    resizeCanvas();
    updateDifficultyByScore();
    updateHUD();

    gameState = 'PLAYING';
    startBGM();
    animationFrameId = requestAnimationFrame(gameLoop);
}

function pauseGame() {
    if (gameState !== 'PLAYING') return;
    gameState = 'PAUSED';
    stopBGM();
    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    pausePaceSummaryEl.textContent = `Ritmo: ${currentPaceLabel} (${score} PTS)`;
    pauseScreen.classList.remove('hidden');
    pauseScreen.classList.add('flex');
}

function resumeGame() {
    if (gameState !== 'PAUSED') return;
    pauseScreen.classList.add('hidden');
    pauseScreen.classList.remove('flex');
    lastFrameTime = 0;
    gameState = 'PLAYING';
    startBGM();
    animationFrameId = requestAnimationFrame(gameLoop);
}

function exitToMainMenu() {
    stopBGM();
    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    gameState = 'START';
    notes = [];
    particles = [];
    comboBadgeEl.classList.add('hidden');
    hudPlayerTagEl.classList.add('hidden');
    pauseBtn.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    pauseScreen.classList.remove('flex');
    gameOverScreen.classList.add('hidden');
    gameOverScreen.classList.remove('flex');
    syncPlayerLoginUI();
    showLoginScreen();
    startHighscoreEl.textContent = highscore;
}

function triggerGameOver() {
    gameState = 'GAMEOVER';
    stopBGM();
    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    pauseBtn.classList.add('hidden');
    rewardToast.classList.add('hidden');
    playSystemSound('gameover');

    if (score > highscore) {
        highscore = score;
        localStorage.setItem('snax_saucerush_highscore', String(highscore));
        startHighscoreEl.textContent = highscore;
        finalCommentEl.textContent = `¡NUEVO RÉCORD, ${currentPlayerName.toUpperCase()}!`;
    } else {
        finalCommentEl.textContent = '¡Se enfriaron las alitas!';
    }

    const accuracyPct = notesSpawned > 0 ? Math.min(100, Math.round((notesHit / notesSpawned) * 100)) : 0;

    let rankLabel = 'APRENDIZ';
    if (score >= 22000) rankLabel = 'LEYENDA SNAX';
    else if (score >= 9500) rankLabel = 'COMANDANTE PICANTE';
    else if (score >= 6000) rankLabel = 'MAESTRO SALSERO';
    else if (score >= 3000) rankLabel = 'SALSERO PRO';

    finalPlayerNameEl.textContent = currentPlayerName.toUpperCase();
    finalScoreEl.textContent = score;
    highscoreValEl.textContent = highscore;
    finalRankProfileEl.textContent = `${rankLabel} (${accuracyPct}%)`;

    let topCouponCode = 'NINGUNO';
    let allUnlockedCodes = 'NINGUNO';

    if (unlockedRewardsThisRun.length > 0) {
        const topReward = unlockedRewardsThisRun[unlockedRewardsThisRun.length - 1];
        topCouponCode = topReward.code;
        allUnlockedCodes = unlockedRewardsThisRun.map(r => r.code).join(', ');

        couponTitleEl.textContent = topReward.title;
        couponDescEl.textContent = topReward.desc;
        couponCodeTextEl.textContent = topReward.code;
        copyCouponBtn.textContent = 'COPIAR';

        allUnlockedBadgesEl.innerHTML = '';
        unlockedRewardsThisRun.forEach(r => {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'pixel-font text-[8px] px-1.5 py-0.5 rounded border ' +
                (r.id === topReward.id ? 'bg-yellow-400 text-black border-white' : 'bg-gray-800 text-yellow-300 border-yellow-500/40');
            chip.textContent = r.shortLabel;
            chip.addEventListener('click', () => {
                couponTitleEl.textContent = r.title;
                couponDescEl.textContent = r.desc;
                couponCodeTextEl.textContent = r.code;
                copyCouponBtn.textContent = 'COPIAR';
            });
            allUnlockedBadgesEl.appendChild(chip);
        });

        unlockedCouponBox.classList.remove('hidden');
        noCouponHint.classList.add('hidden');
    } else {
        unlockedCouponBox.classList.add('hidden');
        noCouponHint.classList.remove('hidden');
    }

    sendToGoogleSheets({
        juego: 'SAUCE RUSH',
        jugador: currentPlayerName,
        puntuacion: score,
        precision: `${accuracyPct}%`,
        detalle: `Salsas: ${notesHit}/${notesSpawned} | Hielos: ${iceDodged}/${iceSpawned}`,
        comboMax: maxStreak,
        rango: `${rankLabel} (${score} PTS)`,
        cupon: topCouponCode,
        cuponesPartida: allUnlockedCodes
    });

    gameOverScreen.classList.remove('hidden');
    gameOverScreen.classList.add('flex');
}

// --- Eventos de Interfaz ---
copyCouponBtn.addEventListener('click', () => {
    const code = couponCodeTextEl.textContent;
    const tempInput = document.createElement('input');
    tempInput.value = code;
    document.body.appendChild(tempInput);
    tempInput.select();
    try {
        document.execCommand('copy');
        copyCouponBtn.textContent = '¡COPIADO!';
        playSystemSound('bonus');
        setTimeout(() => { copyCouponBtn.textContent = 'COPIAR'; }, 2000);
    } catch (err) {
        copyCouponBtn.textContent = code;
    }
    document.body.removeChild(tempInput);
});

openRewardsBtn.addEventListener('click', () => {
    rewardsModal.classList.remove('hidden');
    rewardsModal.classList.add('flex');
});
closeRewardsBtn.addEventListener('click', () => {
    rewardsModal.classList.add('hidden');
    rewardsModal.classList.remove('flex');
});

openGuideBtn.addEventListener('click', () => {
    guideModal.classList.remove('hidden');
    guideModal.classList.add('flex');
});
closeGuideBtn.addEventListener('click', () => {
    guideModal.classList.add('hidden');
    guideModal.classList.remove('flex');
});

playerNameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') startGame();
});

startBtn.addEventListener('click', startGame);
pauseBtn.addEventListener('click', pauseGame);
resumeBtn.addEventListener('click', resumeGame);
pauseRestartBtn.addEventListener('click', startGame);
exitMenuBtn.addEventListener('click', exitToMainMenu);
restartBtn.addEventListener('click', startGame);
gameOverMenuBtn.addEventListener('click', exitToMainMenu);

function toggleAudio() {
    soundEnabled = !soundEnabled;
    syncSoundButtons();
    if (soundEnabled && gameState === 'PLAYING') startBGM();
    else stopBGM();
}
soundToggleBtn.addEventListener('click', toggleAudio);
pauseSoundBtn.addEventListener('click', toggleAudio);

renderLivesHUD();
