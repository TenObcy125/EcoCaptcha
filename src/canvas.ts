import questions from "./set.json";

type Bin = "glass" | "paper" | "plastic" | "bio";
type Question = {
    name?: string;
    src: string;
    bin: Bin;
    correct: string;
    wrong: string;
};
type GameCallbacks = {
    onAnswer: (correct: boolean, message: string) => void;
    onProgress: (progress: number) => void;
    onRoundEnd: (won: boolean) => void;
};

const WIDTH = 512;
const HEIGHT = 600;
const TOTAL_QUESTIONS = 3;
const CURSOR_SIZE = 32;
const HOTSPOT = 16; // dla strzałki z czubkiem w rogu ustaw np. 4
const START = { x: WIDTH / 2, y: 250 };
const DROP_ANIM_DURATION = 420; // ms
const RETURN_ANIM_DURATION = 360; // ms

export const BIN_POSITIONS = {
    glass: { x: 25, y: 390 },
    paper: { x: 145, y: 390 },
    plastic: { x: 265, y: 390 },
    bio: { x: 385, y: 390 }
};
const BIN_SIZE = { width: 100, height: 130 };
const BINS = Object.keys(BIN_POSITIONS) as Bin[];

function easeOutBack(t: number) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export function createCanvasGame(
    canvas: HTMLCanvasElement,
    callbacks: GameCallbacks
) {
    const ctx = canvas.getContext("2d")!;

    // ostry obraz na ekranach HiDPI
    const dpr = window.devicePixelRatio || 1;
    canvas.width = WIDTH * dpr;
    canvas.height = HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const imageCache: Record<string, HTMLImageElement> = {};
    let frame = 0;
    let dragging = false;
    let answered = false;
    let finished = false;
    let destroyed = false;
    let questionIndex = 0;
    let score = 0;
    let hovered: Bin | null = null;
    let chosen: Bin | null = null;
    let trash = { ...START, size: 110, alpha: 1, rotation: 0 };
    let round: Question[] = [];

    // Stan fizyki bujania podczas przeciągania
    let lastPointerX = START.x;
    let targetRotation = 0;

    // Stan animacji wpadania do kosza
    let dropAnim: {
        startTime: number;
        fromX: number;
        fromY: number;
        fromSize: number;
        fromRotation: number;
        toX: number;
        toY: number;
    } | null = null;

    // Stan animacji powrotu na środek
    let returnAnim: {
        startTime: number;
        fromX: number;
        fromY: number;
        fromSize: number;
        fromRotation: number;
    } | null = null;

    // Przeglądarka rysuje kursor w rozmiarze pliku, więc zmniejszamy go sami.
    const cursors = { default: "auto", grab: "grabbing" };

    function makeCursor(
        key: keyof typeof cursors,
        src: string,
        fallback: string
    ) {
        const img = new Image();
        img.onload = () => {
            if (destroyed) return;
            const small = document.createElement("canvas");
            small.width = small.height = CURSOR_SIZE;
            drawContain(
                small.getContext("2d")!,
                img,
                0,
                0,
                CURSOR_SIZE,
                CURSOR_SIZE
            );
            cursors[key] = `url("${small.toDataURL()}") ${HOTSPOT} ${HOTSPOT}, ${fallback}`;
            setCursor(dragging);
        };
        img.src = src;
    }

    function setCursor(grabbing: boolean) {
        document.documentElement.style.cursor = grabbing
            ? cursors.grab
            : cursors.default;
    }

    // rysuje obrazek w ramce bez rozciągania
    function drawContain(
        c: CanvasRenderingContext2D,
        img: HTMLImageElement,
        x: number,
        y: number,
        w: number,
        h: number
    ) {
        if (!img.complete || !img.naturalWidth) return;
        const s = Math.min(w / img.naturalWidth, h / img.naturalHeight);
        const dw = img.naturalWidth * s;
        const dh = img.naturalHeight * s;
        c.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    }

    function loadImage(src: string) {
        if (!imageCache[src]) {
            const img = new Image();
            img.onload = requestRender;
            img.src = src;
            imageCache[src] = img;
        }
        return imageCache[src];
    }

    function requestRender() {
        if (frame || destroyed) return;
        frame = requestAnimationFrame(() => {
            frame = 0;
            render();
        });
    }

    function drawBackground() {
        const bg = loadImage("/assets/background.png");
        if (!bg.complete || !bg.naturalWidth) return;
        const s = Math.max(WIDTH / bg.naturalWidth, HEIGHT / bg.naturalHeight);
        const w = bg.naturalWidth * s;
        const h = bg.naturalHeight * s;
        ctx.drawImage(bg, (WIDTH - w) / 2, (HEIGHT - h) / 2, w, h);
    }

    function highlight(bin: Bin, color: string) {
        const { x, y } = BIN_POSITIONS[bin];
        ctx.beginPath();
        ctx.roundRect(x - 6, y - 6, BIN_SIZE.width + 12, BIN_SIZE.height + 12, 16);
        ctx.fillStyle = color + "33";
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 4;
        ctx.stroke();
    }

    function drawBadge(text: string, rightX: number, topY: number) {
        ctx.save();
        ctx.font = "800 13px 'Nunito', sans-serif";
        const padX = 10;
        const height = 26;
        const textWidth = ctx.measureText(text).width;
        const width = textWidth + padX * 2;

        // Utrzymaj badge w granicach canvasu
        const bx = Math.min(Math.max(8, rightX - width / 2), WIDTH - width - 8);
        const by = Math.max(8, topY - height / 2);

        ctx.shadowColor = "rgba(0, 0, 0, 0.16)";
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 2;

        ctx.beginPath();
        ctx.roundRect(bx, by, width, height, 999);
        ctx.fillStyle = "#1cb0f6";
        ctx.fill();

        ctx.shadowColor = "transparent";
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, bx + width / 2, by + height / 2 + 0.5);
        ctx.restore();
    }

    function render() {
        ctx.clearRect(0, 0, WIDTH, HEIGHT);
        drawBackground();

        const question = round[questionIndex];
        if (!question) return;

        if (hovered) highlight(hovered, "#1cb0f6");
        if (chosen) {
            if (chosen !== question.bin) highlight(chosen, "#ef4444");
            highlight(question.bin, "#22c55e");
        }

        for (const bin of BINS) {
            const { x, y } = BIN_POSITIONS[bin];
            drawContain(
                ctx,
                loadImage(`/assets/${bin}.png`),
                x,
                y,
                BIN_SIZE.width,
                BIN_SIZE.height
            );
        }

        // Płynne bujanie i wygaszanie kąta podczas przeciągania
        if (dragging) {
            trash.rotation += (targetRotation - trash.rotation) * 0.22;
            targetRotation *= 0.84;

            if (Math.abs(targetRotation) > 0.002 || Math.abs(trash.rotation) > 0.002) {
                requestRender();
            } else {
                trash.rotation = 0;
                targetRotation = 0;
            }
        }

        // Animacja powrotu na pozycję startową
        if (returnAnim) {
            const elapsed = performance.now() - returnAnim.startTime;
            const t = Math.min(1, elapsed / RETURN_ANIM_DURATION);
            const ease = easeOutBack(t);

            trash.x = returnAnim.fromX + (START.x - returnAnim.fromX) * ease;
            trash.y = returnAnim.fromY + (START.y - returnAnim.fromY) * ease;
            trash.size = returnAnim.fromSize + (110 - returnAnim.fromSize) * ease;
            trash.rotation = returnAnim.fromRotation * (1 - t);

            if (t < 1) {
                requestRender();
            } else {
                returnAnim = null;
                trash = { ...START, size: 110, alpha: 1, rotation: 0 };
            }
        }

        // Aktualizacja animacji znikania / obrotu / zmniejszania
        if (dropAnim) {
            const elapsed = performance.now() - dropAnim.startTime;
            const t = Math.min(1, elapsed / DROP_ANIM_DURATION);
            const ease = 1 - Math.pow(1 - t, 3); // easeOutCubic

            trash.x = dropAnim.fromX + (dropAnim.toX - dropAnim.fromX) * ease;
            trash.y = dropAnim.fromY + (dropAnim.toY - dropAnim.fromY) * ease;
            trash.size = dropAnim.fromSize * (1 - ease * 0.85);
            trash.rotation = dropAnim.fromRotation + ease * Math.PI * 1.5; // obrót o 270 stopni
            trash.alpha = 1 - ease;

            if (t < 1) {
                requestRender();
            } else {
                dropAnim = null;
                trash.alpha = 0;
            }
        }

        if (trash.alpha > 0.01) {
            const { x, y, size, alpha, rotation } = trash;
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(x, y);
            ctx.rotate(rotation);
            drawContain(ctx, loadImage(question.src), -size / 2, -size / 2, size, size);
            ctx.restore();

            // Badge z name w rogu obrazka podczas chwytania
            if (dragging && question.name) {
                drawBadge(question.name, x + size / 2 - 8, y - size / 2 + 8);
            }
        }
    }

    function newRound() {
        const pool = [...(questions as Question[])];
        for (let i = pool.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        round = pool.slice(0, TOTAL_QUESTIONS);
    }

    function loadQuestion() {
        dropAnim = null;
        returnAnim = null;
        targetRotation = 0;
        trash = { ...START, size: 110, alpha: 1, rotation: 0 };
        answered = false;
        hovered = chosen = null;
        callbacks.onProgress(questionIndex + 1);
        requestRender();
    }

    function getPointer(event: PointerEvent) {
        const rect = canvas.getBoundingClientRect();
        return {
            x: ((event.clientX - rect.left) * WIDTH) / rect.width,
            y: ((event.clientY - rect.top) * HEIGHT) / rect.height
        };
    }

    function getBinAt(x: number, y: number) {
        return (
            BINS.find((bin) => {
                const p = BIN_POSITIONS[bin];
                return (
                    x >= p.x &&
                    x <= p.x + BIN_SIZE.width &&
                    y >= p.y &&
                    y <= p.y + BIN_SIZE.height
                );
            }) ?? null
        );
    }

    function onPointerDown(event: PointerEvent) {
        if (answered || finished) return;
        const p = getPointer(event);
        const half = trash.size / 2;
        if (Math.abs(p.x - trash.x) > half || Math.abs(p.y - trash.y) > half) return;
        returnAnim = null;
        dragging = true;
        lastPointerX = p.x;
        targetRotation = 0;
        trash = { ...trash, size: 128 }; // lekkie powiększenie od razu po chwyceniu
        canvas.setPointerCapture(event.pointerId);
        setCursor(true);
        requestRender();
    }

    function onPointerMove(event: PointerEvent) {
        if (!dragging) return;
        const p = getPointer(event);
        const dx = p.x - lastPointerX;
        lastPointerX = p.x;

        // Przechył zależny od prędkości poziomej (ograniczony do ok. ±20°)
        targetRotation = Math.max(-0.35, Math.min(0.35, dx * 0.022));

        trash = { ...trash, x: p.x, y: p.y, size: 128, alpha: 1 };
        hovered = getBinAt(p.x, p.y);
        requestRender();
    }

    function onPointerUp(event: PointerEvent) {
        if (!dragging) return;
        dragging = false;
        hovered = null;
        targetRotation = 0;
        setCursor(false);

        const p = getPointer(event);
        const bin = event.type === "pointercancel" ? null : getBinAt(p.x, p.y);

        if (!bin) {
            // Uruchom animację powrotu na pozycję startową
            returnAnim = {
                startTime: performance.now(),
                fromX: trash.x,
                fromY: trash.y,
                fromSize: trash.size,
                fromRotation: trash.rotation
            };
        } else {
            const question = round[questionIndex];
            const correct = bin === question.bin;
            answered = true;
            chosen = bin;
            if (correct) score++;

            // Uruchom animację wpadania do środka wybranego pojemnika
            dropAnim = {
                startTime: performance.now(),
                fromX: trash.x,
                fromY: trash.y,
                fromSize: trash.size,
                fromRotation: trash.rotation,
                toX: BIN_POSITIONS[bin].x + BIN_SIZE.width / 2,
                toY: BIN_POSITIONS[bin].y + 45
            };

            callbacks.onAnswer(correct, correct ? question.correct : question.wrong);
        }
        requestRender();
    }

    function next() {
        if (!answered || finished) return;
        if (questionIndex === TOTAL_QUESTIONS - 1) {
            finished = true;
            callbacks.onRoundEnd(score === TOTAL_QUESTIONS);
            return;
        }
        questionIndex++;
        loadQuestion();
    }

    function restartRound() {
        questionIndex = score = 0;
        finished = false;
        newRound();
        loadQuestion();
    }

    const events = [
        ["pointerdown", onPointerDown],
        ["pointermove", onPointerMove],
        ["pointerup", onPointerUp],
        ["pointercancel", onPointerUp]
    ] as const;

    canvas.style.touchAction = "none";
    events.forEach(([name, fn]) => canvas.addEventListener(name, fn));
    makeCursor("default", "/assets/cursor-default.png", "auto");
    makeCursor("grab", "/assets/cursor-grab.png", "grabbing");
    restartRound();

    return {
        next,
        restartRound,
        destroy() {
            destroyed = true;
            cancelAnimationFrame(frame);
            events.forEach(([name, fn]) => canvas.removeEventListener(name, fn));
            document.documentElement.style.cursor = "";
        }
    };
}