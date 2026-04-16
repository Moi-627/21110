const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreBoard = document.getElementById('score-board');
const levelDisplay = document.getElementById('level-display');
const healthValue = document.getElementById('health-value');
const healthBarFill = document.getElementById('health-bar-fill');
const gameOverScreen = document.getElementById('game-over');
const mainMenu = document.getElementById('main-menu');
const statusBar = document.getElementById('status-bar');
const levelUpOverlay = document.getElementById('level-up-overlay');
const nextLevelNum = document.getElementById('next-level-num');
const finalScoreSpan = document.getElementById('final-score');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const fighterOpts = document.querySelectorAll('.fighter-opt');
const modeBtns = document.querySelectorAll('.mode-btn');

canvas.width = 600;
canvas.height = 800;

// 遊戲平衡
const MAX_HEALTH = 3;
const BASE_LEVEL_UP_POINTS = 250;
const MAX_LEVEL = 10;

// 狀態
let gameState = 'MENU';
let gameMode = 'classic'; // classic, time, hell
let score = 0;
let level = 1;
let levelTarget = BASE_LEVEL_UP_POINTS;
let timeRemaining = 60; // 限時模式用
let keys = {};
let bullets = [];
let enemies = [];
let stars = [];
let selectedFighterType = 'blue';
let lastTime = 0;

for (let i = 0; i < 100; i++) {
    stars.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        size: Math.random() * 2,
        speed: Math.random() * 2 + 1
    });
}

class Player {
    constructor(type) {
        this.type = type;
        this.width = 40;
        this.height = 50;
        this.x = canvas.width / 2 - this.width / 2;
        this.y = canvas.height - 100;
        this.health = gameMode === 'hell' ? 1 : MAX_HEALTH;
        this.invincibleTime = 0;
        this.shootCooldown = 0;

        if (type === 'blue') { this.speed = 6; this.shootCooldownMax = 10; this.color = '#00aaff'; }
        else if (type === 'red') { this.speed = 8; this.shootCooldownMax = 15; this.color = '#ff4444'; }
        else if (type === 'gold') { this.speed = 4.5; this.shootCooldownMax = 7; this.color = '#ffaa00'; }

        // 限時模式子彈加倍射速
        if (gameMode === 'time') this.shootCooldownMax = Math.max(3, this.shootCooldownMax / 2);
    }

    draw() {
        if (this.invincibleTime > 0 && Math.floor(Date.now() / 100) % 2 === 0) return;
        ctx.save();
        ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
        const fireSize = 5 + Math.random() * 10;
        ctx.beginPath(); ctx.fillStyle = this.color; ctx.arc(-8, 20, fireSize / 2, 0, Math.PI * 2); ctx.arc(8, 20, fireSize / 2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.strokeStyle = this.color; ctx.lineWidth = 2; ctx.fillStyle = '#111';
        if (this.type === 'blue') { ctx.moveTo(0, -25); ctx.lineTo(10, -5); ctx.lineTo(25, 10); ctx.lineTo(10, 10); ctx.lineTo(12, 25); ctx.lineTo(-12, 25); ctx.lineTo(-10, 10); ctx.lineTo(-25, 10); ctx.lineTo(-10, -5); }
        else if (this.type === 'red') { ctx.moveTo(0, -25); ctx.lineTo(15, 25); ctx.lineTo(0, 15); ctx.lineTo(-15, 25); }
        else if (this.type === 'gold') { ctx.moveTo(0, -20); ctx.lineTo(20, -20); ctx.lineTo(25, 5); ctx.lineTo(15, 5); ctx.lineTo(15, 25); ctx.lineTo(-15, 25); ctx.lineTo(-15, 5); ctx.lineTo(-25, 5); ctx.lineTo(-20, -20); }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
    }

    update() {
        if (keys['ArrowLeft'] || keys['a']) this.x -= this.speed;
        if (keys['ArrowRight'] || keys['d']) this.x += this.speed;
        if (keys['ArrowUp'] || keys['w']) this.y -= this.speed;
        if (keys['ArrowDown'] || keys['s']) this.y += this.speed;
        this.x = Math.max(0, Math.min(canvas.width - this.width, this.x));
        this.y = Math.max(0, Math.min(canvas.height - this.height, this.y));
        if (this.shootCooldown > 0) this.shootCooldown--;
        if (keys[' '] && this.shootCooldown === 0) { this.shoot(); this.shootCooldown = this.shootCooldownMax; }
        if (this.invincibleTime > 0) this.invincibleTime--;
    }

    takeDamage() {
        if (this.invincibleTime <= 0) {
            this.health--;
            this.invincibleTime = 90;
            updateUI();
            if (this.health <= 0) endGame();
        }
    }

    shoot() {
        if (this.type === 'gold') bullets.push(new Bullet(this.x + this.width / 2, this.y, this.color));
        bullets.push(new Bullet(this.x + 5, this.y + 10, this.color));
        bullets.push(new Bullet(this.x + this.width - 5, this.y + 10, this.color));
    }
}

class Bullet {
    constructor(x, y, color) { this.x = x; this.y = y; this.speed = 10; this.radius = 3; this.color = color || '#00ffff'; }
    draw() { ctx.beginPath(); ctx.fillStyle = this.color; ctx.shadowBlur = 8; ctx.shadowColor = this.color; ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0; }
    update() { this.y -= this.speed; }
}

class Enemy {
    constructor() {
        this.width = 40; this.height = 40;
        this.x = Math.random() * (canvas.width - this.width);
        this.y = -this.height;
        let speedMult = 1 + (level - 1) * 0.15;
        if (gameMode === 'hell') speedMult *= 2;
        this.speed = (Math.random() * 2 + 2) * speedMult;
    }
    draw() {
        ctx.save(); ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
        ctx.beginPath(); ctx.strokeStyle = '#ff4444'; ctx.lineWidth = 2; ctx.fillStyle = '#222';
        ctx.moveTo(0, 20); ctx.lineTo(20, -10); ctx.lineTo(10, -20); ctx.lineTo(-10, -20); ctx.lineTo(-20, -10);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
    }
    update() { this.y += this.speed; }
}

let player = new Player('blue');

function updateUI() {
    scoreBoard.textContent = `分數: ${score}`;
    if (gameMode === 'time') {
        levelDisplay.textContent = `時間: ${Math.ceil(timeRemaining)}s`;
        levelDisplay.style.color = timeRemaining < 10 ? '#ff4444' : '#ffaa00';
    } else {
        levelDisplay.textContent = `關卡: ${level}${level === MAX_LEVEL ? ' (MAX)' : ''}`;
        levelDisplay.style.color = '#ffaa00';
    }
    healthValue.textContent = player.health;
    const maxHP = gameMode === 'hell' ? 1 : MAX_HEALTH;
    healthBarFill.style.width = `${(player.health / maxHP) * 100}%`;
}

function spawnEnemy() {
    let baseChance = 0.02 + (level * 0.015);
    if (gameMode === 'hell') baseChance *= 1.5;
    if (gameMode === 'time') baseChance = 0.08; // 限時模式固定高密度
    if (gameState === 'PLAYING' && Math.random() < Math.min(baseChance, 0.2)) {
        enemies.push(new Enemy());
    }
}

function handleCollisions() {
    for (let i = bullets.length - 1; i >= 0; i--) {
        for (let j = enemies.length - 1; j >= 0; j--) {
            const b = bullets[i], e = enemies[j];
            if (b && e && b.x > e.x && b.x < e.x + e.width && b.y > e.y && b.y < e.y + e.height) {
                bullets.splice(i, 1); enemies.splice(j, 1); score += 10;
                if (gameMode === 'classic' && level < MAX_LEVEL && score >= levelTarget) {
                    level++; levelTarget += level * BASE_LEVEL_UP_POINTS;
                    nextLevelNum.textContent = level; levelUpOverlay.classList.remove('hidden');
                    setTimeout(() => { levelUpOverlay.classList.add('hidden'); }, 1500);
                }
                updateUI(); break;
            }
        }
    }
    enemies.forEach((e, index) => {
        if (player.x < e.x + e.width - 10 && player.x + player.width > e.x + 10 && player.y < e.y + e.height - 10 && player.y + player.height > e.y + 10) {
            enemies.splice(index, 1); player.takeDamage();
        }
    });
}

function startGame() {
    gameState = 'PLAYING';
    mainMenu.classList.add('hidden');
    statusBar.classList.remove('hidden');
    score = 0; level = 1; levelTarget = BASE_LEVEL_UP_POINTS; timeRemaining = 60;
    bullets = []; enemies = [];
    player = new Player(selectedFighterType);
    updateUI();
    lastTime = performance.now();
}

function endGame() {
    gameState = 'GAMEOVER';
    gameOverScreen.classList.remove('hidden');
    finalScoreSpan.textContent = score;
}

fighterOpts.forEach(opt => {
    opt.addEventListener('click', () => {
        fighterOpts.forEach(o => o.classList.remove('selected'));
        opt.classList.add('selected'); selectedFighterType = opt.dataset.type;
    });
});

modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        modeBtns.forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected'); gameMode = btn.dataset.mode;
    });
});

startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', () => { gameOverScreen.classList.add('hidden'); startGame(); });

function gameLoop(now) {
    const deltaTime = (now - lastTime) / 1000;
    lastTime = now;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    stars.forEach(star => {
        ctx.fillStyle = 'white'; ctx.beginPath(); ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2); ctx.fill();
        star.y += star.speed; if (star.y > canvas.height) star.y = 0;
    });

    if (gameState === 'PLAYING') {
        if (gameMode === 'time') {
            timeRemaining -= deltaTime;
            updateUI();
            if (timeRemaining <= 0) endGame();
        }

        player.update(); player.draw();
        bullets.forEach((b, index) => {
            b.update(); b.draw(); if (b.y < -20) bullets.splice(index, 1);
        });
        spawnEnemy();
        enemies.forEach((e, index) => {
            e.update(); e.draw(); if (e.y > canvas.height) enemies.splice(index, 1);
        });
        handleCollisions();
    }
    requestAnimationFrame(gameLoop);
}

gameLoop(0);
