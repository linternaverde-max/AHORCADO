/**
 * ==========================================================================
 * AHORCADO JS - CORE LOGIC & EDUCATIONAL STRING INSPECTOR
 * ==========================================================================
 */

// BANK OF WORDS BY CATEGORIES
const WORDS_BANK = {
    "Tecnología": [
        "PROGRAMACION", "COMPUTADORA", "ALGORITMO", "SERVIDOR", "JAVASCRIPT", 
        "CIBERNETICO", "ROBOTICA", "INTELIGENCIA", "INTERNET", "DISPOSITIVO"
    ],
    "Animales": [
        "ORNITORRINCO", "LEOPARDO", "MURCIELAGO", "CHIMPANCE", "HIPOPOTAMO", 
        "CAMALEON", "GUACAMAYA", "TARANTULA", "DELFIN", "DINOSAURIO"
    ],
    "Países": [
        "MEXICO", "ALEMANIA", "ARGENTINA", "MADAGASCAR", "SINGAPUR", 
        "AUSTRALIA", "FINLANDIA", "MARRUECOS", "JAPON", "CANADA"
    ],
    "Astronomía": [
        "CONSTELACION", "SUPERNOVA", "GALAXIA", "TELESCOPIO", "ASTEROIDE", 
        "NEBULOSA", "GRAVEDAD", "UNIVERSO", "PLANETA", "ASTRONAUTA"
    ]
};

// GAME STATE
let state = {
    originalWord: "",       // Secret word with accents/case preserved
    normalizedWord: "",     // Secret word lowercase & without accents
    category: "",           // Current word category
    guessedLetters: new Set(), // Set of normalized guessed letters
    remainingAttempts: 6,   // Attempts left before losing (max 6)
    streak: 0,              // Current winning streak
    isSoundEnabled: true,   // Sound toggle
    isGameOver: false       // Block input if game ended
};

// SOUND SYNTHESIZER (Web Audio API)
const SoundSynth = {
    ctx: null,

    init() {
        if (!this.ctx) {
            // Lazy load AudioContext on first user interaction
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    },

    playTone(freq, type, duration, volume) {
        if (!state.isSoundEnabled) return;
        this.init();
        
        try {
            const osc = this.ctx.createOscillator();
            const gainNode = this.ctx.createGain();
            
            osc.type = type;
            osc.frequency.value = freq;
            
            gainNode.gain.setValueAtTime(volume, this.ctx.currentTime);
            // Smooth decay to avoid pops
            gainNode.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);
            
            osc.connect(gainNode);
            gainNode.connect(this.ctx.destination);
            
            osc.start();
            osc.stop(this.ctx.currentTime + duration);
        } catch (e) {
            console.warn("Audio synthesis error:", e);
        }
    },

    playCorrect() {
        // Success: A pleasant arpeggio (C5 -> E5 -> G5)
        const now = 0.08;
        this.playTone(523.25, 'triangle', 0.25, 0.15);
        setTimeout(() => this.playTone(659.25, 'triangle', 0.25, 0.15), 80);
        setTimeout(() => this.playTone(783.99, 'triangle', 0.35, 0.15), 160);
    },

    playIncorrect() {
        // Failure: A short low buzzing tone sliding down
        this.playTone(180, 'sawtooth', 0.3, 0.12);
    },

    playVictory() {
        // Win: A cheerful major chord flourish
        const times = [0, 80, 160, 240, 320, 480];
        const freqs = [523.25, 659.25, 783.99, 1046.50, 1318.51, 1567.98]; // C5, E5, G5, C6, E6, G6
        
        times.forEach((t, i) => {
            setTimeout(() => {
                this.playTone(freqs[i], 'sine', 0.4, 0.18);
            }, t);
        });
    },

    playDefeat() {
        // Lose: A sad descending, sliding minor progression
        const times = [0, 180, 360, 540];
        const freqs = [349.23, 311.13, 261.63, 196.00]; // F4, Eb4, C4, G3
        
        times.forEach((t, i) => {
            setTimeout(() => {
                this.playTone(freqs[i], 'sawtooth', 0.5, 0.12);
            }, t);
        });
    }
};

// STRING NORMALIZATION UTILITY
// Explanations for the String Inspector:
// 1. .normalize("NFD"): Decomposes characters like 'Á' to 'A' + '´' (combining accent).
// 2. .replace(/[\u0300-\u036f]/g, ""): Deletes the combining accents, keeping only base letters.
// 3. .toLowerCase(): Standardizes to lowercase for comparison.
function normalizeString(str) {
    return str
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
}

// DOM ELEMENTS
const DOM = {
    // Top actions
    btnSound: document.getElementById('btn-sound'),
    btnHelp: document.getElementById('btn-help'),
    streakCount: document.getElementById('streak-count'),
    
    // Game Panel
    currentCategory: document.getElementById('current-category'),
    attemptsLeft: document.getElementById('attempts-left'),
    wordDisplay: document.getElementById('word-display'),
    virtualKeyboard: document.getElementById('virtual-keyboard'),
    btnNextWord: document.getElementById('btn-next-word'),
    btnCustomChallenge: document.getElementById('btn-custom-challenge'),
    
    // SVG Parts
    parts: [
        document.getElementById('part-head'),
        document.getElementById('part-body'),
        document.getElementById('part-left-arm'),
        document.getElementById('part-right-arm'),
        document.getElementById('part-left-leg'),
        document.getElementById('part-right-leg')
    ],
    partFace: document.getElementById('part-face'),
    
    // String Inspector
    inspectRawWord: document.getElementById('inspect-raw-word'),
    inspectWordLength: document.getElementById('inspect-word-length'),
    inspectNormalizedWord: document.getElementById('inspect-normalized-word'),
    inspectArrayContent: document.getElementById('inspect-array-content'),
    inspectGuessedSet: document.getElementById('inspect-guessed-set'),
    inspectFailedList: document.getElementById('inspect-failed-list'),
    
    // Modal Game Over
    modalGameover: document.getElementById('modal-gameover'),
    gameoverTitle: document.getElementById('gameover-title'),
    gameoverEmoji: document.getElementById('gameover-emoji'),
    gameoverMessage: document.getElementById('gameover-message'),
    revealWord: document.getElementById('reveal-word'),
    statAttempts: document.getElementById('stat-attempts'),
    statStreak: document.getElementById('stat-streak'),
    btnRestart: document.getElementById('btn-restart'),
    
    // Modal Custom Word
    modalCustom: document.getElementById('modal-custom'),
    btnCloseCustom: document.getElementById('btn-close-custom'),
    btnCancelCustom: document.getElementById('btn-cancel-custom'),
    formCustomWord: document.getElementById('form-custom-word'),
    customWordInput: document.getElementById('custom-word-input'),
    previewNormalized: document.getElementById('preview-normalized'),
    validationWarning: document.getElementById('validation-warning'),
    
    // Modal Help
    modalHelp: document.getElementById('modal-help'),
    btnCloseHelp: document.getElementById('btn-close-help'),
    btnCloseHelpConfirm: document.getElementById('btn-close-help-confirm')
};

// INITIALIZE APP
function init() {
    // Load streak from localStorage
    const savedStreak = localStorage.getItem('ahorcado_streak');
    if (savedStreak !== null) {
        state.streak = parseInt(savedStreak, 10);
        DOM.streakCount.textContent = state.streak;
    }
    
    // Set up Sound settings
    const savedSound = localStorage.getItem('ahorcado_sound');
    if (savedSound !== null) {
        state.isSoundEnabled = savedSound === 'true';
        updateSoundButtonUI();
    }

    // Build Keyboard
    buildVirtualKeyboard();
    
    // Attach Event Listeners
    setupEventListeners();
    
    // Start First Game
    startNewGame();
}

// BUILD VIRTUAL KEYBOARD IN SPANISH (Contains Ñ)
function buildVirtualKeyboard() {
    const spanishAlphabet = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ".split("");
    DOM.virtualKeyboard.innerHTML = "";
    
    spanishAlphabet.forEach(letter => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "key";
        button.textContent = letter;
        button.setAttribute("data-key", letter.toLowerCase());
        button.id = `key-${letter.toLowerCase()}`;
        
        button.addEventListener("click", () => {
            SoundSynth.init(); // Warm up synth on click
            handleLetterGuess(letter.toLowerCase());
        });
        
        DOM.virtualKeyboard.appendChild(button);
    });
}

// SETUP EVENT LISTENERS
function setupEventListeners() {
    // Game buttons
    DOM.btnNextWord.addEventListener("click", () => startNewGame());
    DOM.btnRestart.addEventListener("click", () => {
        hideModal(DOM.modalGameover);
        startNewGame();
    });
    
    // Sound settings
    DOM.btnSound.addEventListener("click", () => {
        state.isSoundEnabled = !state.isSoundEnabled;
        localStorage.setItem('ahorcado_sound', state.isSoundEnabled);
        updateSoundButtonUI();
        SoundSynth.init(); // Warm up on toggle
    });
    
    // Help Modals
    DOM.btnHelp.addEventListener("click", () => showModal(DOM.modalHelp));
    DOM.btnCloseHelp.addEventListener("click", () => hideModal(DOM.modalHelp));
    DOM.btnCloseHelpConfirm.addEventListener("click", () => hideModal(DOM.modalHelp));
    
    // Custom Challenge Modals
    DOM.btnCustomChallenge.addEventListener("click", () => {
        DOM.customWordInput.value = "";
        DOM.previewNormalized.textContent = "-";
        DOM.validationWarning.classList.add("hidden");
        showModal(DOM.modalCustom);
    });
    DOM.btnCloseCustom.addEventListener("click", () => hideModal(DOM.modalCustom));
    DOM.btnCancelCustom.addEventListener("click", () => hideModal(DOM.modalCustom));
    
    // Live validation for custom word input
    DOM.customWordInput.addEventListener("input", (e) => {
        const value = e.target.value;
        // Check for disallowed characters (numbers, punctuation, symbols)
        // Allow Spanish alphabet characters, accents, spaces
        const filteredValue = value.replace(/[^a-zA-ZáéíóúüÁÉÍÓÚÜñÑ\s]/g, "");
        
        if (value !== filteredValue) {
            DOM.validationWarning.classList.remove("hidden");
            e.target.value = filteredValue;
        } else {
            DOM.validationWarning.classList.add("hidden");
        }
        
        if (filteredValue.trim().length > 0) {
            DOM.previewNormalized.textContent = `"${normalizeString(filteredValue)}"`;
        } else {
            DOM.previewNormalized.textContent = "-";
        }
    });
    
    // Custom Challenge Submission
    DOM.formCustomWord.addEventListener("submit", (e) => {
        e.preventDefault();
        const customWord = DOM.customWordInput.value.trim().toUpperCase();
        
        if (customWord.length > 0) {
            hideModal(DOM.modalCustom);
            startNewGame(customWord, "Reto Personalizado");
        }
    });

    // Keyboard bindings (Physical Keyboard)
    window.addEventListener("keydown", (e) => {
        // Ignore if game is over or in modal input focus
        if (state.isGameOver) return;
        if (document.activeElement === DOM.customWordInput) return;
        if (DOM.modalGameover.classList.contains("hidden") === false) return;
        if (DOM.modalHelp.classList.contains("hidden") === false) return;
        if (DOM.modalCustom.classList.contains("hidden") === false) return;
        
        const key = e.key.toLowerCase();
        
        // Match a-z or ñ
        if (/^[a-zñ]$/.test(key)) {
            handleLetterGuess(key);
        }
    });
}

// TOGGLE SOUND BUTTON UI
function updateSoundButtonUI() {
    const iconOn = DOM.btnSound.querySelector(".icon-on");
    const iconOff = DOM.btnSound.querySelector(".icon-off");
    
    if (state.isSoundEnabled) {
        iconOn.classList.remove("hidden");
        iconOff.classList.add("hidden");
        DOM.btnSound.title = "Sonido Activado";
    } else {
        iconOn.classList.add("hidden");
        iconOff.classList.remove("hidden");
        DOM.btnSound.title = "Sonido Silenciado";
    }
}

// START NEW GAME STATE
function startNewGame(customWord = null, customCategory = null) {
    state.isGameOver = false;
    state.guessedLetters.clear();
    state.remainingAttempts = 6;
    
    if (customWord) {
        state.originalWord = customWord;
        state.category = customCategory;
    } else {
        // Pick random category
        const categories = Object.keys(WORDS_BANK);
        const randomCategory = categories[Math.floor(Math.random() * categories.length)];
        
        // Pick random word
        const wordsList = WORDS_BANK[randomCategory];
        const randomWord = wordsList[Math.floor(Math.random() * wordsList.length)];
        
        state.originalWord = randomWord;
        state.category = randomCategory;
    }
    
    state.normalizedWord = normalizeString(state.originalWord);
    
    // UI resets
    DOM.currentCategory.textContent = state.category;
    DOM.attemptsLeft.textContent = state.remainingAttempts;
    DOM.attemptsLeft.classList.remove("critical");
    
    // Reset SVG
    DOM.parts.forEach(part => part.classList.remove("visible"));
    DOM.partFace.classList.remove("visible");
    
    // Enable virtual keyboard keys
    const keys = DOM.virtualKeyboard.querySelectorAll(".key");
    keys.forEach(keyBtn => {
        keyBtn.disabled = false;
        keyBtn.className = "key";
    });
    
    // Draw word lines
    renderWordDisplay();
    
    // Update educational String Inspector
    updateStringInspector();
}

// RENDER WORD LETTERS SLOTS
function renderWordDisplay() {
    DOM.wordDisplay.innerHTML = "";
    
    const chars = state.originalWord.split("");
    chars.forEach((char, index) => {
        const slot = document.createElement("div");
        
        if (char === " ") {
            slot.className = "letter-slot space-slot";
        } else {
            slot.className = "letter-slot";
            const normChar = normalizeString(char);
            
            if (state.guessedLetters.has(normChar)) {
                slot.textContent = char; // Show original with accent
                slot.classList.add("revealed");
            } else {
                slot.textContent = "";
            }
            slot.id = `slot-${index}`;
        }
        
        DOM.wordDisplay.appendChild(slot);
    });
}

// PROCESS GUESSED LETTER
function handleLetterGuess(letter) {
    if (state.isGameOver) return;
    
    // Letter is already guessed, do nothing
    const normGuess = normalizeString(letter);
    if (state.guessedLetters.has(normGuess)) return;
    
    // Add to guessed list
    state.guessedLetters.add(normGuess);
    
    // Disable in virtual keyboard
    const keyBtn = document.getElementById(`key-${normGuess}`);
    
    const isCorrect = state.normalizedWord.includes(normGuess);
    
    if (isCorrect) {
        if (keyBtn) keyBtn.classList.add("correct");
        SoundSynth.playCorrect();
        
        // Re-render word
        renderWordDisplay();
        
        // Check Win condition
        checkGameStatus();
    } else {
        if (keyBtn) keyBtn.classList.add("incorrect");
        state.remainingAttempts--;
        SoundSynth.playIncorrect();
        
        // Animate SVG Ahorcado
        const partIndex = 5 - state.remainingAttempts; // 0 to 5
        if (DOM.parts[partIndex]) {
            DOM.parts[partIndex].classList.add("visible");
        }
        
        // Update Attempts UI
        DOM.attemptsLeft.textContent = state.remainingAttempts;
        if (state.remainingAttempts <= 2) {
            DOM.attemptsLeft.classList.add("critical");
        }
        
        // Check Lose condition
        checkGameStatus();
    }
    
    // Update String Inspector
    updateStringInspector();
}

// CHECK WIN / LOSE CONDITIONS
function checkGameStatus() {
    // Win Condition: All non-space characters are guessed
    const chars = state.originalWord.split("").filter(c => c !== " ");
    const isWon = chars.every(char => state.guessedLetters.has(normalizeString(char)));
    
    if (isWon) {
        state.isGameOver = true;
        state.streak++;
        localStorage.setItem('ahorcado_streak', state.streak);
        DOM.streakCount.textContent = state.streak;
        
        setTimeout(() => {
            showGameOverModal(true);
            SoundSynth.playVictory();
        }, 400);
        return;
    }
    
    // Lose Condition: No attempts left
    if (state.remainingAttempts <= 0) {
        state.isGameOver = true;
        state.streak = 0;
        localStorage.setItem('ahorcado_streak', state.streak);
        DOM.streakCount.textContent = state.streak;
        
        // Show sad face detail on the SVG
        DOM.partFace.classList.add("visible");
        
        setTimeout(() => {
            showGameOverModal(false);
            SoundSynth.playDefeat();
        }, 400);
    }
}

// UPDATE STRINGS AND LOGIC PANEL (Inspector)
function updateStringInspector() {
    // 1. Raw Word info
    DOM.inspectRawWord.textContent = `"${state.originalWord}"`;
    DOM.inspectWordLength.textContent = state.originalWord.length;
    DOM.inspectNormalizedWord.textContent = `"${state.normalizedWord}"`;
    
    // 2. Secret Word Array state representation
    const charsArray = state.originalWord.split("");
    DOM.inspectArrayContent.innerHTML = "";
    
    charsArray.forEach((char, index) => {
        const item = document.createElement("span");
        if (char === " ") {
            item.className = "code-char";
            item.innerHTML = "&nbsp;";
        } else {
            const norm = normalizeString(char);
            const revealed = state.guessedLetters.has(norm);
            item.className = "code-char";
            item.textContent = revealed ? `"${char}"` : `""`;
        }
        
        DOM.inspectArrayContent.appendChild(item);
        if (index < charsArray.length - 1) {
            const comma = document.createTextNode(", ");
            DOM.inspectArrayContent.appendChild(comma);
        }
    });
    
    // 3. Guessed Letters Set
    if (state.guessedLetters.size === 0) {
        DOM.inspectGuessedSet.textContent = "{ }";
    } else {
        const lettersList = Array.from(state.guessedLetters).map(l => `'${l}'`).join(', ');
        DOM.inspectGuessedSet.textContent = `{ ${lettersList} }`;
    }
    
    // 4. Failed guesses list
    const failedList = Array.from(state.guessedLetters).filter(letter => !state.normalizedWord.includes(letter));
    if (failedList.length === 0) {
        DOM.inspectFailedList.textContent = "Ninguna";
        DOM.inspectFailedList.className = "value text-highlight";
    } else {
        DOM.inspectFailedList.textContent = failedList.map(l => l.toUpperCase()).join(", ");
        DOM.inspectFailedList.className = "value text-error";
    }
}

// MODAL CONTROLS
function showModal(modalElement) {
    modalElement.classList.remove("hidden");
}

function hideModal(modalElement) {
    modalElement.classList.add("hidden");
}

function showGameOverModal(isVictory) {
    // Config modal visual styles based on victory/defeat
    if (isVictory) {
        DOM.modalGameover.className = "modal-overlay victory";
        DOM.gameoverEmoji.textContent = "🎉";
        DOM.gameoverTitle.textContent = "¡Victoria!";
        DOM.gameoverMessage.textContent = "¡Increíble! Lograste adivinar la palabra secreta sin terminar colgado.";
    } else {
        DOM.modalGameover.className = "modal-overlay defeat";
        DOM.gameoverEmoji.textContent = "💀";
        DOM.gameoverTitle.textContent = "¡Derrota!";
        DOM.gameoverMessage.textContent = "¡Oh no! Agotaste todos tus intentos. Sigue practicando para mejorar.";
    }
    
    DOM.revealWord.textContent = state.originalWord;
    DOM.statAttempts.textContent = 6 - state.remainingAttempts;
    DOM.statStreak.textContent = state.streak;
    
    showModal(DOM.modalGameover);
}

// START ON RUNTIME
window.addEventListener("DOMContentLoaded", init);
