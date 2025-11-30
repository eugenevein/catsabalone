// Hexagon Grid Logic
console.log("Game script loaded");
class Hex {
    constructor(q, r, s) {
        this.q = q;
        this.r = r;
        this.s = s;
        if (Math.round(q + r + s) !== 0) throw new Error("q + r + s must be 0");
    }

    static add(a, b) {
        return new Hex(a.q + b.q, a.r + b.r, a.s + b.s);
    }

    static subtract(a, b) {
        return new Hex(a.q - b.q, a.r - b.r, a.s - b.s);
    }

    static scale(a, k) {
        return new Hex(a.q * k, a.r * k, a.s * k);
    }

    static direction(direction) {
        const directions = [
            new Hex(1, 0, -1), new Hex(1, -1, 0), new Hex(0, -1, 1),
            new Hex(-1, 0, 1), new Hex(-1, 1, 0), new Hex(0, 1, -1)
        ];
        return directions[direction];
    }

    static neighbor(hex, direction) {
        return Hex.add(hex, Hex.direction(direction));
    }

    equals(other) {
        return this.q === other.q && this.r === other.r && this.s === other.s;
    }

    toString() {
        return `${this.q},${this.r},${this.s}`;
    }
}

class Layout {
    constructor(size, origin) {
        this.size = size;
        this.origin = origin;
    }

    hexToPixel(h) {
        const x = (Math.sqrt(3) * h.q + Math.sqrt(3) / 2 * h.r) * this.size;
        const y = (3 / 2 * h.r) * this.size;
        return { x: x + this.origin.x, y: y + this.origin.y };
    }

    pixelToHex(p) {
        const pt = { x: (p.x - this.origin.x) / this.size, y: (p.y - this.origin.y) / this.size };
        const q = (Math.sqrt(3) / 3 * pt.x - 1 / 3 * pt.y);
        const r = (2 / 3 * pt.y);
        return this.hexRound(q, r, -q - r);
    }

    hexRound(fracQ, fracR, fracS) {
        let q = Math.round(fracQ);
        let r = Math.round(fracR);
        let s = Math.round(fracS);
        const q_diff = Math.abs(q - fracQ);
        const r_diff = Math.abs(r - fracR);
        const s_diff = Math.abs(s - fracS);
        if (q_diff > r_diff && q_diff > s_diff) {
            q = -r - s;
        } else if (r_diff > s_diff) {
            r = -q - s;
        } else {
            s = -q - r;
        }
        return new Hex(q, r, s);
    }
}

// Game Logic
class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');

        this.hexSize = 40;
        this.layout = new Layout(this.hexSize, { x: 0, y: 0 }); // Origin set in resize

        this.board = new Map(); // Hex string -> { player: 1|2, variant: 0-15 }
        this.selection = []; // Array of Hex objects
        this.validMoveTargets = new Map(); // Hex string -> Direction
        this.hoverHex = null;

        this.currentPlayer = 1;
        this.scores = { 1: 0, 2: 0 }; // Marbles lost by opponent (Target: 6)

        this.assets = {
            p1: new Image(),
            p2: new Image()
        };
        this.assets.p1.src = 'assets/cat_faces_black.png'; // Player 1 is Black
        this.assets.p2.src = 'assets/cat_faces_white.png'; // Player 2 is White

        this.isDragging = false;
        this.dragStart = null;
        this.dragCurrent = null;

        this.resize();
        window.addEventListener('resize', () => this.resize());

        this.setupUI();
        this.initBoard();

        // Input handling
        this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        this.canvas.addEventListener('mouseup', (e) => this.handleMouseUp(e));

        this.loop();
    }

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        this.layout.origin = { x: this.canvas.width / 2, y: this.canvas.height / 2 };
        this.draw();
    }

    initBoard() {
        this.scores = { 1: 0, 2: 0 }; // Reset scores
        // Standard Abalone Setup
        // Radius 4 hex grid
        const map = [
            // Player 1 (Black/Fire) - Bottom
            { q: 0, r: 4, s: -4, p: 1 }, { q: 1, r: 3, s: -4, p: 1 }, { q: 2, r: 2, s: -4, p: 1 }, { q: 3, r: 1, s: -4, p: 1 }, { q: 4, r: 0, s: -4, p: 1 },
            { q: -1, r: 4, s: -3, p: 1 }, { q: 0, r: 3, s: -3, p: 1 }, { q: 1, r: 2, s: -3, p: 1 }, { q: 2, r: 1, s: -3, p: 1 }, { q: 3, r: 0, s: -3, p: 1 }, { q: 4, r: -1, s: -3, p: 1 },
            { q: 0, r: 2, s: -2, p: 1 }, { q: 1, r: 1, s: -2, p: 1 }, { q: 2, r: 0, s: -2, p: 1 },

            // Player 2 (White/Water) - Top
            { q: 0, r: -4, s: 4, p: 2 }, { q: -1, r: -3, s: 4, p: 2 }, { q: -2, r: -2, s: 4, p: 2 }, { q: -3, r: -1, s: 4, p: 2 }, { q: -4, r: 0, s: 4, p: 2 },
            { q: 1, r: -4, s: 3, p: 2 }, { q: 0, r: -3, s: 3, p: 2 }, { q: -1, r: -2, s: 3, p: 2 }, { q: -2, r: -1, s: 3, p: 2 }, { q: -3, r: 0, s: 3, p: 2 }, { q: -4, r: 1, s: 3, p: 2 },
            { q: 0, r: -2, s: 2, p: 2 }, { q: -1, r: -1, s: 2, p: 2 }, { q: -2, r: 0, s: 2, p: 2 }
        ];

        this.board.clear();
        // Shuffle variants for uniqueness
        const variants1 = Array.from({ length: 16 }, (_, i) => i).sort(() => Math.random() - 0.5);
        const variants2 = Array.from({ length: 16 }, (_, i) => i).sort(() => Math.random() - 0.5);
        let v1 = 0;
        let v2 = 0;

        map.forEach(m => {
            const variant = m.p === 1 ? variants1[v1++ % 16] : variants2[v2++ % 16];
            this.board.set(new Hex(m.q, m.r, m.s).toString(), { player: m.p, variant: variant });
        });

        this.currentPlayer = 1;
        this.selection = [];
        this.validMoveTargets.clear();
        this.updateTurnIndicator();
    }

    getHex(q, r, s) {
        const data = this.board.get(new Hex(q, r, s).toString());
        return data ? data.player : null;
    }

    getHexData(q, r, s) {
        return this.board.get(new Hex(q, r, s).toString());
    }

    setHex(hex, data) {
        this.board.set(hex.toString(), data);
    }

    removeHex(hex) {
        this.board.delete(hex.toString());
    }

    handleMouseDown(e) {
        const rect = this.canvas.getBoundingClientRect();
        const mouse = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        const hex = this.layout.pixelToHex(mouse);

        // Check if clicked on a valid move target
        if (this.validMoveTargets.has(hex.toString())) {
            const dir = this.validMoveTargets.get(hex.toString());
            this.attemptMove(dir);
            return;
        }

        // Check if clicked on board (radius 4)
        if (Math.max(Math.abs(hex.q), Math.abs(hex.r), Math.abs(hex.s)) > 4) {
            this.selection = [];
            this.validMoveTargets.clear();
            return;
        }

        const player = this.getHex(hex.q, hex.r, hex.s);

        if (player === this.currentPlayer) {
            // Toggle selection
            const index = this.selection.findIndex(h => h.equals(hex));
            if (index !== -1) {
                this.selection.splice(index, 1);
            } else {
                // Add to selection if valid (linear and max 3)
                if (this.selection.length < 3) {
                    this.selection.push(hex);
                    if (!this.isSelectionLinear()) {
                        this.selection.pop(); // Revert if not linear
                        this.selection = [hex];
                    }
                } else {
                    this.selection = [hex];
                }
            }
            this.isDragging = true;
            this.dragStart = mouse;
            this.dragCurrent = mouse;

            this.calculateValidMoves();
        } else {
            // Clicked empty or opponent
            this.selection = [];
            this.validMoveTargets.clear();
        }
    }

    handleMouseMove(e) {
        const rect = this.canvas.getBoundingClientRect();
        const mouse = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        this.hoverHex = this.layout.pixelToHex(mouse);

        if (this.isDragging) {
            this.dragCurrent = mouse;
        }
    }

    handleMouseUp(e) {
        if (!this.isDragging) return;
        this.isDragging = false;
        this.dragCurrent = null;

        const rect = this.canvas.getBoundingClientRect();
        const mouse = { x: e.clientX - rect.left, y: e.clientY - rect.top };

        // Calculate drag direction
        const dx = mouse.x - this.dragStart.x;
        const dy = mouse.y - this.dragStart.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > 30) { // Threshold for drag
            const angle = Math.atan2(dy, dx);
            let segment = Math.round(angle / (Math.PI / 3));
            let hexDir = 0;
            if (segment === 0) hexDir = 0;
            if (segment === -1) hexDir = 1;
            if (segment === -2) hexDir = 2;
            if (segment === -3 || segment === 3) hexDir = 3;
            if (segment === 2) hexDir = 4;
            if (segment === 1) hexDir = 5;

            this.attemptMove(hexDir);
        }
    }

    calculateValidMoves() {
        this.validMoveTargets.clear();
        if (this.selection.length === 0) return;

        for (let dir = 0; dir < 6; dir++) {
            if (this.canMove(dir)) {
                // Add targets
                // For broadside: all destinations
                // For inline: the head's destination

                const isInline = this.selection.length > 1 && this.isInlineWithDirection(dir);

                if (isInline) {
                    // Find head
                    const dirHex = Hex.direction(dir);
                    const sorted = [...this.selection].sort((a, b) => {
                        if (dirHex.q !== 0) return (b.q - a.q) * dirHex.q;
                        if (dirHex.r !== 0) return (b.r - a.r) * dirHex.r;
                        return (b.s - a.s) * dirHex.s;
                    });
                    const head = sorted[0];
                    const target = Hex.neighbor(head, dir);
                    this.validMoveTargets.set(target.toString(), dir);
                } else {
                    // Broadside
                    for (let hex of this.selection) {
                        const target = Hex.neighbor(hex, dir);
                        this.validMoveTargets.set(target.toString(), dir);
                    }
                }
            }
        }
    }

    canMove(direction) {
        if (this.selection.length === 0) return false;

        const isInline = this.selection.length > 1 && this.isInlineWithDirection(direction);

        if (isInline) {
            return this.canMoveInline(direction);
        } else {
            return this.canMoveBroadside(direction);
        }
    }

    canMoveBroadside(direction) {
        for (let hex of this.selection) {
            const dest = Hex.neighbor(hex, direction);
            if (this.board.has(dest.toString())) return false; // Blocked
            if (Math.max(Math.abs(dest.q), Math.abs(dest.r), Math.abs(dest.s)) > 4) return false; // Off board
        }
        return true;
    }

    canMoveInline(direction) {
        const dirHex = Hex.direction(direction);
        const sorted = [...this.selection].sort((a, b) => {
            if (dirHex.q !== 0) return (b.q - a.q) * dirHex.q;
            if (dirHex.r !== 0) return (b.r - a.r) * dirHex.r;
            return (b.s - a.s) * dirHex.s;
        });

        const head = sorted[0];
        let current = Hex.neighbor(head, direction);
        let opponentCount = 0;

        while (true) {
            if (Math.max(Math.abs(current.q), Math.abs(current.r), Math.abs(current.s)) > 4) {
                return true; // Can push off board or move to edge
            }

            if (!this.board.has(current.toString())) {
                return true; // Empty spot
            }

            const content = this.getHex(current.q, current.r, current.s);
            if (content === this.currentPlayer) {
                return false; // Blocked by own
            } else {
                opponentCount++;
                if (opponentCount >= this.selection.length) return false; // Cannot push >= own strength
                current = Hex.neighbor(current, direction);
            }
        }
    }

    isSelectionLinear() {
        if (this.selection.length <= 1) return true;
        if (this.selection.length > 3) return false;

        // Sort selection to check adjacency
        // Just check if they form a line
        // A line means constant q, constant r, or constant s
        const q0 = this.selection[0].q;
        const r0 = this.selection[0].r;
        const s0 = this.selection[0].s;

        const sameQ = this.selection.every(h => h.q === q0);
        const sameR = this.selection.every(h => h.r === r0);
        const sameS = this.selection.every(h => h.s === s0);

        if (!sameQ && !sameR && !sameS) return false;

        // Check connectivity
        // Sort by the changing coordinate
        let sorted = [...this.selection];
        if (sameQ) sorted.sort((a, b) => a.r - b.r);
        else if (sameR) sorted.sort((a, b) => a.q - b.q);
        else sorted.sort((a, b) => a.q - b.q); // sameS

        for (let i = 0; i < sorted.length - 1; i++) {
            const dist = Math.max(
                Math.abs(sorted[i].q - sorted[i + 1].q),
                Math.abs(sorted[i].r - sorted[i + 1].r),
                Math.abs(sorted[i].s - sorted[i + 1].s)
            );
            if (dist !== 1) return false;
        }

        return true;
    }

    attemptMove(direction) {
        if (!this.canMove(direction)) return;

        // Check alignment
        const isInline = this.selection.length > 1 && this.isInlineWithDirection(direction);

        if (isInline) {
            this.moveInline(direction);
        } else {
            this.moveBroadside(direction);
        }
    }

    isInlineWithDirection(direction) {
        // Check if the direction matches the line of the selection
        const h1 = this.selection[0];
        const h2 = this.selection[1];
        const diff = Hex.subtract(h2, h1);

        // Normalize diff
        const max = Math.max(Math.abs(diff.q), Math.abs(diff.r), Math.abs(diff.s));
        const norm = new Hex(diff.q / max, diff.r / max, diff.s / max);

        const dirHex = Hex.direction(direction);
        const oppDirHex = Hex.scale(dirHex, -1);

        return (norm.q === dirHex.q && norm.r === dirHex.r && norm.s === dirHex.s) ||
            (norm.q === oppDirHex.q && norm.r === oppDirHex.r && norm.s === oppDirHex.s);
    }

    moveBroadside(direction) {
        // All destination hexes must be empty
        const moves = [];
        for (let hex of this.selection) {
            const dest = Hex.neighbor(hex, direction);
            moves.push({ from: hex, to: dest });
        }

        this.executeMoves(moves);
    }

    moveInline(direction) {
        // Sort selection by direction. The one furthest in direction is the "head".
        const dirHex = Hex.direction(direction);

        // Project onto direction vector to sort
        // Dot product-ish?
        // Just sort by coordinate that changes
        // q changes: sort by q * dir.q

        const sorted = [...this.selection].sort((a, b) => {
            if (dirHex.q !== 0) return (b.q - a.q) * dirHex.q;
            if (dirHex.r !== 0) return (b.r - a.r) * dirHex.r;
            return (b.s - a.s) * dirHex.s;
        });

        const head = sorted[0];
        let current = Hex.neighbor(head, direction);
        let pushed = [];

        while (true) {
            if (Math.max(Math.abs(current.q), Math.abs(current.r), Math.abs(current.s)) > 4) break;
            if (!this.board.has(current.toString())) break;

            const content = this.getHex(current.q, current.r, current.s);
            if (content !== this.currentPlayer) {
                pushed.push(current);
                current = Hex.neighbor(current, direction);
            } else {
                break; // Should not happen if canMove checked
            }
        }

        const updates = [];

        if (pushed.length > 0) {
            const lastOpp = pushed[pushed.length - 1];
            const dest = Hex.neighbor(lastOpp, direction);

            if (Math.max(Math.abs(dest.q), Math.abs(dest.r), Math.abs(dest.s)) > 4) {
                this.scores[this.currentPlayer]++;
            } else {
                updates.push({ hex: dest, val: this.getHexData(lastOpp.q, lastOpp.r, lastOpp.s) });
            }

            for (let i = pushed.length - 2; i >= 0; i--) {
                const h = pushed[i];
                const next = Hex.neighbor(h, direction);
                updates.push({ hex: next, val: this.getHexData(h.q, h.r, h.s) });
            }
        }

        for (let h of sorted) {
            const next = Hex.neighbor(h, direction);
            updates.push({ hex: next, val: this.getHexData(h.q, h.r, h.s) }); // Keep variant
        }

        this.selection.forEach(h => this.board.delete(h.toString()));
        pushed.forEach(h => this.board.delete(h.toString()));

        updates.forEach(u => {
            this.board.set(u.hex.toString(), u.val);
        });

        this.endTurn();
    }

    executeMoves(moves) {
        // Need to preserve variants
        const moveData = moves.map(m => ({
            from: m.from,
            to: m.to,
            data: this.getHexData(m.from.q, m.from.r, m.from.s)
        }));

        moveData.forEach(m => this.board.delete(m.from.toString()));
        moveData.forEach(m => this.board.set(m.to.toString(), m.data));
        this.endTurn();
    }

    endTurn() {
        this.selection = [];
        this.validMoveTargets.clear();
        this.currentPlayer = this.currentPlayer === 1 ? 2 : 1;
        this.updateTurnIndicator();
    }

    updateTurnIndicator() {
        const el = document.getElementById('turn-indicator');
        el.innerText = `Player ${this.currentPlayer}'s Turn`;
        el.style.color = this.currentPlayer === 1 ? '#e94560' : '#45aee9';

        // Check scores
        if (this.scores[1] >= 6) {
            alert("Player 1 Wins!");
            this.initBoard();
        } else if (this.scores[2] >= 6) {
            alert("Player 2 Wins!");
            this.initBoard();
        }
    }

    checkVictory() {
        // Handled in updateTurnIndicator
    }

    setupUI() {
        const rulesBtn = document.getElementById('rules-btn');
        const resetBtn = document.getElementById('reset-btn');
        const modal = document.getElementById('rules-modal');
        const closeBtn = document.getElementById('close-rules');
        const rulesText = document.getElementById('rules-text');

        rulesBtn.addEventListener('click', () => {
            modal.classList.remove('hidden');
            this.loadRules(rulesText);
        });

        closeBtn.addEventListener('click', () => {
            modal.classList.add('hidden');
        });

        window.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.add('hidden');
            }
        });

        resetBtn.addEventListener('click', () => {
            this.initBoard();
        });
    }

    loadRules(container) {
        container.innerHTML = `
            <h3>Цель игры</h3>
            <p>Вытолкнуть 6 шаров противника за пределы поля.</p>
            
            <h3>Ход игры</h3>
            <p>Игроки ходят по очереди. В свой ход можно переместить 1, 2 или 3 своих шара.</p>
            
            <h3>Перемещение</h3>
            <p>Шары можно перемещать в любом из 6 направлений на одну клетку.</p>
            <p>Можно перемещать линию шаров (вдоль линии) или группу шаров боком (параллельно).</p>
            
            <h3>Сумито (Выталкивание)</h3>
            <p>Если ваша линия шаров длиннее линии противника (3 против 2, 3 против 1, 2 против 1), вы можете вытолкнуть их.</p>
            <p>За позицией противника должна быть пустая клетка или край доски.</p>
        `;
    }

    update() {
        // Animations could go here
    }

    draw() {
        // Clear
        this.ctx.fillStyle = '#1a1a2e';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw Grid
        const radius = 4;
        for (let q = -radius; q <= radius; q++) {
            let r1 = Math.max(-radius, -q - radius);
            let r2 = Math.min(radius, -q + radius);
            for (let r = r1; r <= r2; r++) {
                const s = -q - r;
                const hex = new Hex(q, r, s);
                const pixel = this.layout.hexToPixel(hex);

                // Draw Hexagon
                this.drawHex(pixel, '#16213e', '#0f3460');

                // Draw Marble
                if (this.board.has(hex.toString())) {
                    const data = this.board.get(hex.toString());
                    this.drawMarble(pixel, data.player, data.variant);
                }

                // Draw Selection
                if (this.selection.some(h => h.equals(hex))) {
                    this.drawHighlight(pixel);
                }

                // Draw valid move targets
                if (this.validMoveTargets.has(hex.toString())) {
                    this.drawMoveTarget(pixel, hex);
                }
            }
        }

        // Draw Drag Arrow
        if (this.isDragging && this.dragStart && this.dragCurrent) {
            this.drawArrow(this.dragStart, this.dragCurrent);
        }

        // Draw Scores
        this.ctx.fillStyle = '#fff';
        this.ctx.font = '20px Outfit';
        this.ctx.textAlign = 'left';
        this.ctx.fillText(`P1 Captured: ${this.scores[1]}/6`, 20, this.canvas.height - 20);
        this.ctx.textAlign = 'right';
        this.ctx.fillText(`P2 Captured: ${this.scores[2]}/6`, this.canvas.width - 20, this.canvas.height - 20);
    }

    drawHex(pixel, fill, stroke) {
        this.ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const angle = 2 * Math.PI / 6 * (i + 0.5);
            const x = pixel.x + this.hexSize * Math.cos(angle);
            const y = pixel.y + this.hexSize * Math.sin(angle);
            if (i === 0) this.ctx.moveTo(x, y);
            else this.ctx.lineTo(x, y);
        }
        this.ctx.closePath();
        this.ctx.fillStyle = fill;
        this.ctx.fill();
        this.ctx.strokeStyle = stroke;
        this.ctx.lineWidth = 2;
        this.ctx.stroke();
    }

    drawMarble(pixel, player, variant) {
        const img = player === 1 ? this.assets.p1 : this.assets.p2;
        const size = this.hexSize * 1.6; // Slightly smaller than hex * 2

        this.ctx.save();
        this.ctx.beginPath();
        this.ctx.arc(pixel.x, pixel.y, this.hexSize * 0.8, 0, Math.PI * 2);
        this.ctx.clip();

        if (img.complete) {
            // Calculate sprite position
            // 4x4 grid
            const col = variant % 4;
            const row = Math.floor(variant / 4);
            const spriteW = img.width / 4;
            const spriteH = img.height / 4;

            this.ctx.drawImage(img,
                col * spriteW, row * spriteH, spriteW, spriteH,
                pixel.x - size / 2, pixel.y - size / 2, size, size
            );
        } else {
            // Fallback
            this.ctx.fillStyle = player === 1 ? '#e94560' : '#45aee9';
            this.ctx.fill();
        }

        // Shine effect
        this.ctx.beginPath();
        this.ctx.arc(pixel.x - size * 0.2, pixel.y - size * 0.2, size * 0.1, 0, Math.PI * 2);
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        this.ctx.fill();

        this.ctx.restore();
    }

    drawHighlight(pixel) {
        this.ctx.beginPath();
        this.ctx.arc(pixel.x, pixel.y, this.hexSize * 0.8, 0, Math.PI * 2);
        this.ctx.strokeStyle = '#fff';
        this.ctx.lineWidth = 3;
        this.ctx.stroke();
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
        this.ctx.fill();
    }

    drawMoveTarget(pixel, hex) {
        // Highlight target hex
        this.ctx.beginPath();
        this.ctx.arc(pixel.x, pixel.y, this.hexSize * 0.4, 0, Math.PI * 2);
        this.ctx.fillStyle = 'rgba(0, 255, 0, 0.3)';
        this.ctx.fill();
        this.ctx.strokeStyle = 'rgba(0, 255, 0, 0.8)';
        this.ctx.lineWidth = 2;
        this.ctx.stroke();

        // Hover effect
        if (this.hoverHex && this.hoverHex.equals(hex)) {
            this.ctx.beginPath();
            this.ctx.arc(pixel.x, pixel.y, this.hexSize * 0.6, 0, Math.PI * 2);
            this.ctx.fillStyle = 'rgba(0, 255, 0, 0.5)';
            this.ctx.fill();
        }
    }

    drawArrow(from, to) {
        const headlen = 15;
        const angle = Math.atan2(to.y - from.y, to.x - from.x);

        this.ctx.beginPath();
        this.ctx.moveTo(from.x, from.y);
        this.ctx.lineTo(to.x, to.y);
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        this.ctx.lineWidth = 5;
        this.ctx.stroke();

        this.ctx.beginPath();
        this.ctx.moveTo(to.x, to.y);
        this.ctx.lineTo(to.x - headlen * Math.cos(angle - Math.PI / 6), to.y - headlen * Math.sin(angle - Math.PI / 6));
        this.ctx.lineTo(to.x - headlen * Math.cos(angle + Math.PI / 6), to.y - headlen * Math.sin(angle + Math.PI / 6));
        this.ctx.lineTo(to.x, to.y);
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        this.ctx.fill();
    }

    loop() {
        this.update();
        this.draw();
        requestAnimationFrame(() => this.loop());
    }
}

// Start the game when the page loads
window.addEventListener('load', () => {
    const game = new Game();
});
