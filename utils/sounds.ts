class SoundEngine {
    private bgmEnabled: boolean = true;
    private sfxEnabled: boolean = true;
    private initialized: boolean = false;
    private hasWelcomed: boolean = false;
    private bgmAudio: HTMLAudioElement | null = null;
    private sounds: Map<string, HTMLAudioElement> = new Map();
    private pendingWelcome: boolean = false;

    constructor() {
        // Pre-initialize audio objects
        this.sounds.set('welcome', new Audio('/sounds/welcome-back.mp3'));
        this.sounds.set('hover', new Audio('/sounds/reload.mp3'));
        this.sounds.set('click', new Audio('/sounds/shoot.mp3'));
        this.sounds.set('scan', new Audio('/sounds/uplink.mp3'));
        this.sounds.set('bgm', new Audio('/sounds/red_alert_motorized.mp3'));
        
        // New sounds
        this.sounds.set('data_scanned', new Audio('/sounds/Data Scanned.mp3'));
        this.sounds.set('plan_comm', new Audio('/sounds/Plan Communication.mp3'));
        this.sounds.set('vox_warning', new Audio('/sounds/Vox Warning.mp3'));
        this.sounds.set('action', new Audio('/sounds/How Bout Some Action.mp3'));
        this.sounds.set('analyzing', new Audio('/sounds/Analyzing schematics.mp3'));
        this.sounds.set('disconnected', new Audio('/sounds/Disconnected (Voice).mp3'));
        this.sounds.set('eve_connected', new Audio('/sounds/Eve Connecting.mp3'));
        this.sounds.set('citadel_prompt_01', new Audio('/sounds/Me3 Citadel Prompt01.mp3'));
        this.sounds.set('citadel_prompt_04', new Audio('/sounds/Me3 Citadel Prompt04.mp3'));
        this.sounds.set('search_destroy', new Audio('/sounds/Search and destroy.mp3'));
        this.sounds.set('anything_help', new Audio('/sounds/Anything I can help w_.mp3'));
        this.sounds.set('hold_line', new Audio('/sounds/Hold the line.mp3'));
        
        // Configure BGM
        const bgm = this.sounds.get('bgm');
        if (bgm) {
            bgm.loop = true;
            bgm.volume = 0.15; // Low level background music
            this.bgmAudio = bgm;
        }

        // Configure other volumes
        const welcome = this.sounds.get('welcome');
        if (welcome) welcome.volume = 1.0; // Increased volume

        const hover = this.sounds.get('hover');
        if (hover) hover.volume = 0.2;

        const click = this.sounds.get('click');
        if (click) click.volume = 0.3;

        const scan = this.sounds.get('scan');
        if (scan) scan.volume = 0.15;

        // Global unlock listener
        this.setupUnlockListener();
    }

    private setupUnlockListener() {
        const unlock = () => {
            // Try to play BGM to unlock audio
            if (this.bgmEnabled && this.bgmAudio && this.bgmAudio.paused) {
                this.bgmAudio.play()
                    .then(() => {
                        this.removeUnlockListeners(unlock);
                    })
                    .catch(() => {
                        // Still blocked, keep listeners
                    });
            }
            
            // Play pending welcome if needed
            if (this.pendingWelcome) {
                const welcome = this.sounds.get('welcome');
                if (welcome) {
                    welcome.currentTime = 0;
                    welcome.play()
                        .then(() => {
                            this.pendingWelcome = false;
                            this.removeUnlockListeners(unlock);
                        })
                        .catch(e => console.error("Welcome play failed:", e));
                }
            }
        };

        window.addEventListener('click', unlock);
        window.addEventListener('keydown', unlock);
        window.addEventListener('touchstart', unlock);
        window.addEventListener('pointerdown', unlock);
    }

    private removeUnlockListeners(handler: EventListener) {
        window.removeEventListener('click', handler);
        window.removeEventListener('keydown', handler);
        window.removeEventListener('touchstart', handler);
        window.removeEventListener('pointerdown', handler);
    }

    async preloadAll() {
        const promises = Array.from(this.sounds.values()).map(audio => {
            return new Promise((resolve) => {
                // If already ready, resolve immediately
                if (audio.readyState >= 3) {
                    resolve(true);
                    return;
                }
                audio.addEventListener('canplaythrough', resolve, { once: true });
                audio.addEventListener('error', resolve, { once: true });
                audio.load();
            });
        });
        
        // Race with a timeout
        const timeout = new Promise(resolve => setTimeout(resolve, 3000));
        await Promise.race([Promise.all(promises), timeout]);
        this.initialized = true;
    }

    toggleBgm() {
        this.bgmEnabled = !this.bgmEnabled;
        if (this.bgmEnabled) {
            this.bgmAudio?.play().catch(() => {});
        } else {
            this.bgmAudio?.pause();
        }
        return this.bgmEnabled;
    }

    pauseBgm() {
        this.bgmAudio?.pause();
    }

    resumeBgm() {
        if (this.bgmEnabled) {
            this.bgmAudio?.play().catch(() => {});
        }
    }

    toggleSfx() {
        this.sfxEnabled = !this.sfxEnabled;
        return this.sfxEnabled;
    }

    isBgmEnabled() {
        return this.bgmEnabled;
    }

    isSfxEnabled() {
        return this.sfxEnabled;
    }

    private play(key: string) {
        if (key === 'bgm') {
            if (!this.bgmEnabled) return;
        } else {
            if (!this.sfxEnabled) return;
        }
        
        const audio = this.sounds.get(key);
        if (audio) {
            if (key === 'bgm') {
                audio.play().catch(() => {});
            } else {
                // Clone for overlapping sounds
                const clone = audio.cloneNode() as HTMLAudioElement;
                clone.volume = audio.volume;
                clone.play().catch(() => {});
            }
        }
    }

    welcome() {
        // If we already welcomed, don't do it again unless forced (logic handled by caller if needed)
        // But here we want to ensure it plays if it failed before.
        
        if (!this.sfxEnabled) return;
        
        const audio = this.sounds.get('welcome');
        if (!audio) return;

        // Reset time just in case
        audio.currentTime = 0;

        // Try to play immediately
        const playPromise = audio.play();
        if (playPromise !== undefined) {
            playPromise
                .then(() => {
                    this.hasWelcomed = true;
                    this.pendingWelcome = false;
                })
                .catch(error => {
                    console.log("Autoplay blocked, queuing welcome sound");
                    this.pendingWelcome = true;
                });
        }
        
        // Start BGM
        this.startBgm();
    }

    startBgm() {
        if (!this.bgmEnabled || !this.bgmAudio) return;
        this.bgmAudio.play().catch(() => {
            // BGM will be handled by the unlock listener
        });
    }

    hover() {
        this.play('hover');
    }

    click() {
        this.play('click');
    }

    scan() {
        this.play('scan');
    }

    logo() {
        this.scan();
    }

    success() {
        this.play('click'); 
    }

    analyzing() { this.play('analyzing'); }
    voxWarning() { this.play('vox_warning'); }
    dataScanned() { this.play('data_scanned'); }
    disconnected() { this.play('disconnected'); }
    eveConnected() { this.play('eve_connected'); }
    action() { this.play('action'); }
    planComm() { this.play('plan_comm'); }
    citadelPrompt01() { this.play('citadel_prompt_01'); }
    citadelPrompt04() { this.play('citadel_prompt_04'); }
    searchDestroy() { this.play('search_destroy'); }
    anythingHelp() { this.play('anything_help'); }
    holdLine() { this.play('hold_line'); }

    error() {
        this.play('click');
    }
}

export const sounds = new SoundEngine();
