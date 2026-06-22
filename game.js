/* ═══════════════════════════════════════════════
   Chess Master — game.js
   Frontend: Talks to Python Flask backend (chess.py)
   All game logic runs on Python server
   ═══════════════════════════════════════════════ */

'use strict';

// ─── API Base URL ────────────────────────────────
const API = 'http://127.0.0.1:5000';

// ─── Sound System ────────────────────────────────
let audioCtx = null;
let soundEnabled = true;

function getAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

function playSound(type) {
  if (!soundEnabled) return;
  try {
    const ac = getAudio();
    const now = ac.currentTime;
    const sounds = {
      move: () => {
        const osc = ac.createOscillator(), gain = ac.createGain();
        osc.connect(gain); gain.connect(ac.destination);
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(120, now + 0.1);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now); osc.stop(now + 0.13);
      },
      capture: () => {
        for (let i = 0; i < 2; i++) {
          const osc = ac.createOscillator(), gain = ac.createGain();
          osc.connect(gain); gain.connect(ac.destination);
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(150 - i*40, now + i*0.04);
          osc.frequency.exponentialRampToValueAtTime(50, now + 0.18);
          gain.gain.setValueAtTime(0.4, now + i*0.04);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
          osc.start(now + i*0.04); osc.stop(now + 0.22);
        }
      },
      check: () => {
        [880, 660].forEach((f, i) => {
          const osc = ac.createOscillator(), gain = ac.createGain();
          osc.connect(gain); gain.connect(ac.destination);
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now + i*0.15);
          gain.gain.setValueAtTime(0.28, now + i*0.15);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4 + i*0.15);
          osc.start(now + i*0.15); osc.stop(now + 0.45 + i*0.15);
        });
      },
      castle: () => {
        [200, 260].forEach((f, i) => {
          const osc = ac.createOscillator(), gain = ac.createGain();
          osc.connect(gain); gain.connect(ac.destination);
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, now + i*0.12);
          osc.frequency.exponentialRampToValueAtTime(f*0.4, now + 0.1 + i*0.12);
          gain.gain.setValueAtTime(0.3, now + i*0.12);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14 + i*0.12);
          osc.start(now + i*0.12); osc.stop(now + 0.16 + i*0.12);
        });
      },
      promote: () => {
        [523, 659, 784, 1047].forEach((f, i) => {
          const osc = ac.createOscillator(), gain = ac.createGain();
          osc.connect(gain); gain.connect(ac.destination);
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now + i*0.1);
          gain.gain.setValueAtTime(0.22, now + i*0.1);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35 + i*0.1);
          osc.start(now + i*0.1); osc.stop(now + 0.4 + i*0.1);
        });
      },
      gameover: () => {
        [440, 370, 311, 262].forEach((f, i) => {
          const osc = ac.createOscillator(), gain = ac.createGain();
          osc.connect(gain); gain.connect(ac.destination);
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now + i*0.25);
          gain.gain.setValueAtTime(0.28, now + i*0.25);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55 + i*0.25);
          osc.start(now + i*0.25); osc.stop(now + 0.6 + i*0.25);
        });
      },
      win: () => {
        [523,659,784,659,1047].forEach((f, i) => {
          const osc = ac.createOscillator(), gain = ac.createGain();
          osc.connect(gain); gain.connect(ac.destination);
          osc.type = 'square';
          osc.frequency.setValueAtTime(f, now + i*0.13);
          gain.gain.setValueAtTime(0.14, now + i*0.13);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45 + i*0.13);
          osc.start(now + i*0.13); osc.stop(now + 0.5 + i*0.13);
        });
      }
    };
    if (sounds[type]) sounds[type]();
  } catch(e) {}
}

// ─── Constants ───────────────────────────────────
const FILES = 'abcdefgh';
const RANKS = '87654321';

const PIECE_UNICODE = {
  K:'♔', Q:'♕', R:'♖', B:'♗', N:'♘', P:'♙',
  k:'♚', q:'♛', r:'♜', b:'♝', n:'♞', p:'♟'
};

const PIECE_NAMES = {
  K:'King', Q:'Queen', R:'Rook', B:'Bishop', N:'Knight', P:'Pawn',
  k:'King', q:'Queen', r:'Rook', b:'Bishop', n:'Knight', p:'Pawn'
};

// ─── Game State ───────────────────────────────────
let board, selected, validMoves, turn, enPassant, castling;
let gameOver, boardFlipped, gameMode, difficulty;
let moveHistory, historyStack, capturedWhite, capturedBlack;
let timerInterval, timeWhite, timeBlack, timeLimit;
let scoreWhite, scoreBlack, isThinking;
let lastFrom, lastTo;

const INITIAL_BOARD = [
  ['r','n','b','q','k','b','n','r'],
  ['p','p','p','p','p','p','p','p'],
  ['.','.','.','.','.','.','.','.'],
  ['.','.','.','.','.','.','.','.'],
  ['.','.','.','.','.','.','.','.'],
  ['.','.','.','.','.','.','.','.'],
  ['P','P','P','P','P','P','P','P'],
  ['R','N','B','Q','K','B','N','R'],
];

// ─── API Calls to Python Backend ─────────────────
async function apiLegalMoves(r, c) {
  try {
    const res = await fetch(`${API}/legal-moves`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ board, r, c, enPassant, castling })
    });
    const data = await res.json();
    return data.moves || [];
  } catch(e) {
    console.error('API error:', e);
    return [];
  }
}

async function apiValidateMove(fr, fc, tr, tc, promo) {
  try {
    const res = await fetch(`${API}/validate-move`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        board, from: [fr, fc], to: [tr, tc],
        enPassant, castling, promotion: promo
      })
    });
    return await res.json();
  } catch(e) {
    console.error('API error:', e);
    return { valid: false };
  }
}

async function apiAiMove() {
  try {
    const res = await fetch(`${API}/ai-move`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ board, enPassant, castling, difficulty })
    });
    return await res.json();
  } catch(e) {
    console.error('AI API error:', e);
    return { move: null };
  }
}

// ─── Game Init ────────────────────────────────────
function initGame() {
  board = INITIAL_BOARD.map(r => [...r]);
  selected = null;
  validMoves = [];
  turn = 'white';
  enPassant = null;
  castling = { wK:true, wQ:true, bK:true, bQ:true };
  gameOver = false;
  moveHistory = [];
  historyStack = [];
  capturedWhite = [];
  capturedBlack = [];
  isThinking = false;
  lastFrom = null;
  lastTo = null;

  clearInterval(timerInterval);
  timeWhite = timeLimit || 600;
  timeBlack = timeLimit || 600;
  if (timeLimit) startTimer();

  updateTimerDisplay();
  buildBoard();
  renderBoard();
  updateStatus();
  updateMoveHistory();
  updateCaptured();
  updateInfo();

  document.getElementById('player-white').classList.add('active-player');
  document.getElementById('player-black').classList.remove('active-player');
}

function newGame() {
  if (isThinking) return;
  initGame();
}

// ─── Board Builder ────────────────────────────────
function buildBoard() {
  const cb = document.getElementById('chessboard');
  cb.innerHTML = '';

  const rl = document.getElementById('rank-labels');
  const fl = document.getElementById('file-labels');
  rl.innerHTML = ''; fl.innerHTML = '';

  for (let i = 0; i < 8; i++) {
    const rs = document.createElement('span');
    rs.textContent = boardFlipped ? (i+1) : (8-i);
    rl.appendChild(rs);

    const fs = document.createElement('span');
    fs.textContent = boardFlipped ? FILES[7-i] : FILES[i];
    fs.style.flex = '1';
    fl.appendChild(fs);
  }

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = document.createElement('div');
      const dr = boardFlipped ? 7-r : r;
      const dc = boardFlipped ? 7-c : c;
      sq.className = 'square ' + ((dr+dc) % 2 === 0 ? 'light' : 'dark');
      sq.dataset.r = dr;
      sq.dataset.c = dc;
      sq.addEventListener('click', () => onSquareClick(dr, dc));
      sq.addEventListener('dragover', e => e.preventDefault());
      sq.addEventListener('drop', e => {
        e.preventDefault();
        try {
          const data = JSON.parse(e.dataTransfer.getData('text'));
          if (data) onSquareClick(dr, dc);
        } catch(err) {}
      });
      cb.appendChild(sq);
    }
  }
}

// ─── Render Board ─────────────────────────────────
function renderBoard() {
  const squares = document.querySelectorAll('.square');
  squares.forEach(sq => {
    const r = parseInt(sq.dataset.r);
    const c = parseInt(sq.dataset.c);
    const p = board[r][c];

    sq.className = 'square ' + ((r+c) % 2 === 0 ? 'light' : 'dark');

    if (lastFrom && lastFrom[0]===r && lastFrom[1]===c) sq.classList.add('last-from');
    if (lastTo && lastTo[0]===r && lastTo[1]===c) sq.classList.add('last-to');
    if (selected && selected[0]===r && selected[1]===c) sq.classList.add('selected');

    if (validMoves.some(([mr,mc]) => mr===r && mc===c)) {
      sq.classList.add(p !== '.' ? 'valid-capture' : 'valid-move');
    }

    sq.innerHTML = '';
    if (p !== '.') {
      const el = document.createElement('span');
      el.className = 'piece ' + (p === p.toUpperCase() ? 'white-piece' : 'black-piece');
      el.textContent = PIECE_UNICODE[p];
      el.setAttribute('draggable', 'true');
      el.addEventListener('dragstart', e => {
        e.dataTransfer.setData('text', JSON.stringify([r,c]));
        onSquareClick(r, c);
      });
      sq.appendChild(el);
    }
  });
}

// ─── Square Click Handler ─────────────────────────
async function onSquareClick(r, c) {
  if (gameOver || isThinking) return;
  if (gameMode === 'ai' && turn === 'black') return;

  const p = board[r][c];
  const isWhite = p !== '.' && p === p.toUpperCase();
  const isBlack = p !== '.' && p === p.toLowerCase();
  const col = isWhite ? 'white' : isBlack ? 'black' : null;

  // Select own piece
  if (col === turn && !(selected && selected[0]===r && selected[1]===c)) {
    selected = [r, c];
    validMoves = await apiLegalMoves(r, c);
    renderBoard();
    return;
  }

  // Deselect
  if (selected && selected[0]===r && selected[1]===c) {
    selected = null; validMoves = [];
    renderBoard(); return;
  }

  // Make move
  if (selected && validMoves.some(([mr,mc]) => mr===r && mc===c)) {
    await executeMove(selected[0], selected[1], r, c);
    return;
  }

  selected = null; validMoves = [];
  renderBoard();
}

// ─── Execute Move ─────────────────────────────────
async function executeMove(fr, fc, tr, tc, promo) {
  // Check promotion
  const p = board[fr][fc];
  const needsPromo = p && p.toLowerCase() === 'p' && (tr === 0 || tr === 7);

  if (needsPromo && !promo) {
    const choice = await showPromoModal(turn);
    promo = choice;
  }

  // Save state for undo
  historyStack.push({
    board: board.map(r => [...r]),
    enPassant: enPassant ? [...enPassant] : null,
    castling: {...castling},
    turn, lastFrom, lastTo,
    capturedWhite: [...capturedWhite],
    capturedBlack: [...capturedBlack],
    moveHistory: JSON.parse(JSON.stringify(moveHistory))
  });

  const result = await apiValidateMove(fr, fc, tr, tc, promo);

  if (!result.valid) {
    historyStack.pop();
    selected = null; validMoves = [];
    renderBoard(); return;
  }

  // Apply state from Python
  board = result.board;
  enPassant = result.enPassant;
  castling = result.castling;
  lastFrom = [fr, fc];
  lastTo = [tr, tc];
  const prevTurn = turn;
  turn = result.turn;

  // Captured pieces
  if (result.captured && result.captured !== '.') {
    const cap = result.captured;
    if (cap === cap.toUpperCase()) capturedBlack.push(cap);
    else capturedWhite.push(cap);
  }

  // Sound
  if (result.isPromotion) playSound('promote');
  else if (result.isCastle) playSound('castle');
  else if (result.captured && result.captured !== '.') playSound('capture');
  else playSound('move');

  // Notation
  const piece = p.toLowerCase() === 'p' ? '' : p.toUpperCase();
  let notation = piece + FILES[fc] + RANKS[fr] +
    (result.captured !== '.' ? 'x' : '-') + FILES[tc] + RANKS[tr];
  if (result.isCastle) notation = tc === 6 ? 'O-O' : 'O-O-O';
  if (result.isPromotion) notation += '=' + (promo || 'Q').toUpperCase();
  if (result.isCheckmate) notation += '#';
  else if (result.inCheck) { notation += '+'; playSound('check'); }

  recordMoveHistory(notation, prevTurn);

  selected = null; validMoves = [];

  document.getElementById('player-white').classList.toggle('active-player', turn==='white');
  document.getElementById('player-black').classList.toggle('active-player', turn==='black');

  renderBoard();
  updateStatus();
  updateCaptured();
  updateInfo();

  // Game over check
  if (result.isCheckmate) {
    endGame('checkmate', prevTurn === 'white' ? 'White' : 'Black');
    return;
  }
  if (result.isStalemate) {
    endGame('stalemate', null);
    return;
  }

  // AI move
  if (gameMode === 'ai' && turn === 'black' && !gameOver) {
    await doAiMove();
  }
}

// ─── AI Move ─────────────────────────────────────
async function doAiMove() {
  isThinking = true;
  updateStatus();

  // Thinking overlay
  const frame = document.querySelector('.board-frame');
  const overlay = document.createElement('div');
  overlay.className = 'thinking-overlay';
  overlay.innerHTML = '<div class="thinking-dots"><span></span><span></span><span></span></div>';
  frame.appendChild(overlay);

  await new Promise(r => setTimeout(r, 60));

  const result = await apiAiMove();

  if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
  isThinking = false;

  if (!result.move || gameOver) return;

  const [fr, fc, tr, tc] = result.move;

  // Save undo state
  historyStack.push({
    board: board.map(r => [...r]),
    enPassant: enPassant ? [...enPassant] : null,
    castling: {...castling},
    turn, lastFrom, lastTo,
    capturedWhite: [...capturedWhite],
    capturedBlack: [...capturedBlack],
    moveHistory: JSON.parse(JSON.stringify(moveHistory))
  });

  board = result.board;
  enPassant = result.enPassant;
  castling = result.castling;
  lastFrom = [fr, fc];
  lastTo = [tr, tc];
  const prevTurn = turn;
  turn = 'white';

  // Captured
  if (result.captured && result.captured !== '.') {
    const cap = result.captured;
    if (cap === cap.toUpperCase()) capturedBlack.push(cap);
    else capturedWhite.push(cap);
  }

  // Sound
  if (result.isPromotion) playSound('promote');
  else if (result.isCastle) playSound('castle');
  else if (result.captured && result.captured !== '.') playSound('capture');
  else playSound('move');

  // Notation
  const p = INITIAL_BOARD[fr] ? '' : '';
  let notation = FILES[fc] + RANKS[fr] + '-' + FILES[tc] + RANKS[tr];
  if (result.isCastle) notation = tc === 6 ? 'O-O' : 'O-O-O';
  if (result.isPromotion) notation += '=Q';
  if (result.isCheckmate) notation += '#';
  else if (result.inCheck) { notation += '+'; playSound('check'); }

  recordMoveHistory(notation, 'black');

  document.getElementById('player-white').classList.add('active-player');
  document.getElementById('player-black').classList.remove('active-player');

  renderBoard();
  updateStatus();
  updateCaptured();
  updateInfo();

  if (result.isCheckmate) { endGame('checkmate', 'Black'); return; }
  if (result.isStalemate) { endGame('stalemate', null); return; }
}

// ─── Undo Move ────────────────────────────────────
function undoMove() {
  if (historyStack.length === 0 || isThinking) return;
  let steps = gameMode === 'ai' ? Math.min(2, historyStack.length) : 1;
  while (steps-- > 0 && historyStack.length > 0) {
    const prev = historyStack.pop();
    board = prev.board;
    enPassant = prev.enPassant;
    castling = prev.castling;
    turn = prev.turn;
    lastFrom = prev.lastFrom;
    lastTo = prev.lastTo;
    capturedWhite = prev.capturedWhite;
    capturedBlack = prev.capturedBlack;
    moveHistory = prev.moveHistory;
  }
  gameOver = false;
  selected = null; validMoves = [];
  document.getElementById('player-white').classList.toggle('active-player', turn==='white');
  document.getElementById('player-black').classList.toggle('active-player', turn==='black');
  renderBoard(); updateStatus(); updateMoveHistory(); updateCaptured(); updateInfo();
}

// ─── Captured Pieces ──────────────────────────────
function updateCaptured() {
  const bw = document.getElementById('captured-by-white');
  const bb = document.getElementById('captured-by-black');
  bw.innerHTML = capturedBlack.sort().map(p => `<span>${PIECE_UNICODE[p]}</span>`).join('');
  bb.innerHTML = capturedWhite.sort().map(p => `<span>${PIECE_UNICODE[p]}</span>`).join('');
}

// ─── Move History ─────────────────────────────────
function recordMoveHistory(notation, col) {
  if (col === 'white') {
    moveHistory.push({ num: Math.floor(moveHistory.length/2)+1, white: notation, black: '' });
  } else {
    if (moveHistory.length > 0) moveHistory[moveHistory.length-1].black = notation;
    else moveHistory.push({ num:1, white:'...', black: notation });
  }
  updateMoveHistory();
}

function updateMoveHistory() {
  const el = document.getElementById('move-history');
  if (moveHistory.length === 0) {
    el.innerHTML = '<div class="empty-history">No moves yet</div>'; return;
  }
  el.innerHTML = moveHistory.map((m, i) =>
    `<div class="move-row">
      <span class="move-num">${m.num}.</span>
      <span class="move-w ${i===moveHistory.length-1&&turn==='black'?'current':''}">${m.white}</span>
      <span class="move-b ${i===moveHistory.length-1&&turn==='white'&&m.black?'current':''}">${m.black}</span>
    </div>`
  ).join('');
  el.scrollTop = el.scrollHeight;
}

// ─── Status Updates ───────────────────────────────
function updateStatus() {
  const dot = document.getElementById('status-dot');
  const text = document.getElementById('status-text');
  if (gameOver) { dot.className = 'status-indicator gameover'; return; }
  const turnName = turn === 'white' ? 'White' : 'Black';
  if (isThinking) {
    dot.className = 'status-indicator thinking';
    text.textContent = 'AI is thinking...';
  } else {
    dot.className = 'status-indicator';
    text.textContent = gameMode==='ai' && turn==='black'
      ? 'AI is ready to move'
      : `Your turn — ${turnName} to move`;
  }
}

function updateInfo() {
  document.getElementById('total-moves').textContent = moveHistory.length;
  document.getElementById('game-status-text').textContent = gameOver ? 'Ended' : 'Playing';
  document.getElementById('check-status').textContent = '—';
  document.getElementById('mode-display').textContent = gameMode==='ai' ? 'vs AI' : '2 Players';
}

// ─── Timer ────────────────────────────────────────
function startTimer() {
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    if (gameOver || isThinking) return;
    if (turn === 'white') timeWhite--;
    else timeBlack--;
    updateTimerDisplay();
    if (timeWhite <= 0) endGame('timeout', 'Black');
    if (timeBlack <= 0) endGame('timeout', 'White');
  }, 1000);
}

function updateTimerDisplay() {
  const fmt = t => `${String(Math.floor(t/60)).padStart(2,'0')}:${String(Math.max(0,t%60)).padStart(2,'0')}`;
  const wEl = document.getElementById('timer-white');
  const bEl = document.getElementById('timer-black');
  wEl.textContent = timeLimit ? fmt(timeWhite) : '∞';
  bEl.textContent = timeLimit ? fmt(timeBlack) : '∞';
  wEl.classList.toggle('low-time', !!(timeLimit && timeWhite < 30));
  bEl.classList.toggle('low-time', !!(timeLimit && timeBlack < 30));
}

// ─── Game Over ────────────────────────────────────
function endGame(reason, winner) {
  gameOver = true; isThinking = false;
  clearInterval(timerInterval);
  document.getElementById('status-dot').className = 'status-indicator gameover';

  let icon, title, msg;
  if (reason === 'checkmate') {
    icon = winner==='White' ? '♔' : '♚';
    title = 'Checkmate!'; msg = `${winner} wins the game!`;
    if (winner==='White') { scoreWhite++; playSound('win'); }
    else { scoreBlack++; playSound('gameover'); }
  } else if (reason === 'stalemate') {
    icon='⚖'; title='Stalemate!'; msg='The game is a draw'; playSound('gameover');
  } else if (reason === 'resign') {
    icon='⚑'; title='Resigned!'; msg=`${winner} wins by resignation`;
    if (winner==='White') scoreWhite++; else scoreBlack++;
    playSound('gameover');
  } else if (reason === 'timeout') {
    icon='⏱'; title='Time Out!'; msg=`${winner} wins on time`;
    if (winner==='White') scoreWhite++; else scoreBlack++;
    playSound('gameover');
  }

  document.getElementById('score-white').textContent = scoreWhite;
  document.getElementById('score-black').textContent = scoreBlack;

  setTimeout(() => {
    document.getElementById('modal-icon').textContent = icon;
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-msg').textContent = msg;
    document.getElementById('modal-stats').innerHTML =
      `Total moves: ${moveHistory.length}<br>
       Difficulty: ${['Novice','Expert','Master'][difficulty-1]}<br>
       Mode: ${gameMode==='ai'?'vs AI':'2 Players'}`;
    document.getElementById('gameModal').classList.add('show');
  }, 600);
}

function closeModal() { document.getElementById('gameModal').classList.remove('show'); }
function resignGame() {
  if (gameOver || isThinking) return;
  endGame('resign', turn==='white' ? 'Black' : 'White');
}

// ─── Promotion Modal ──────────────────────────────
function showPromoModal(col) {
  return new Promise(resolve => {
    const pieces = col==='white' ? ['Q','R','B','N'] : ['q','r','b','n'];
    const names = ['Queen','Rook','Bishop','Knight'];
    const container = document.getElementById('promo-choices');
    container.innerHTML = '';
    pieces.forEach((p, i) => {
      const btn = document.createElement('div');
      btn.className = 'promo-piece';
      btn.textContent = PIECE_UNICODE[p];
      btn.title = names[i];
      btn.onclick = () => {
        document.getElementById('promoModal').classList.remove('show');
        resolve(p.toLowerCase());
      };
      container.appendChild(btn);
    });
    document.getElementById('promoModal').classList.add('show');
  });
}

// ─── Settings ─────────────────────────────────────
function setMode(mode) {
  gameMode = mode;
  document.getElementById('mode-ai').classList.toggle('active', mode==='ai');
  document.getElementById('mode-pvp').classList.toggle('active', mode==='pvp');
  document.getElementById('difficulty-section').style.display = mode==='ai' ? '' : 'none';
  document.getElementById('black-name').textContent = mode==='ai' ? 'AI Engine' : 'Player 2';
  newGame();
}

function setDifficulty(val) {
  difficulty = parseInt(val);
  const names = ['Novice','Expert','Master'];
  const elos = ['800','1200','1800'];
  document.getElementById('diff-badge').textContent = names[difficulty-1];
  document.getElementById('ai-elo').textContent = elos[difficulty-1];
}

function setTime(mins, btn) {
  document.querySelectorAll('.time-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  timeLimit = mins * 60;
  newGame();
}

function flipBoard() {
  boardFlipped = !boardFlipped;
  buildBoard(); renderBoard();
}

// ─── Header Buttons ───────────────────────────────
document.getElementById('themeToggle').addEventListener('click', () => {
  document.body.classList.toggle('light');
  document.getElementById('themeToggle').textContent = document.body.classList.contains('light') ? '☀' : '🌙';
});

document.getElementById('soundToggle').addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  document.getElementById('soundToggle').textContent = soundEnabled ? '🔊' : '🔇';
});

document.getElementById('fullscreenBtn').addEventListener('click', () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(()=>{});
  else document.exitFullscreen();
});

// ─── Keyboard Shortcuts ───────────────────────────
document.addEventListener('keydown', e => {
  if (e.key==='Escape') { selected=null; validMoves=[]; renderBoard(); }
  if (e.ctrlKey && e.key==='z') undoMove();
  if (e.ctrlKey && e.key==='n') newGame();
});

// ─── Background Particles ────────────────────────
function createParticles() {
  const c = document.getElementById('particles');
  for (let i = 0; i < 30; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    p.style.left = Math.random()*100+'%';
    p.style.setProperty('--dur', (12+Math.random()*10)+'s');
    p.style.setProperty('--delay', (-Math.random()*15)+'s');
    p.style.width = p.style.height = (1+Math.random()*2)+'px';
    c.appendChild(p);
  }
}

// ─── Init ─────────────────────────────────────────
gameMode = 'ai';
difficulty = 2;
timeLimit = 600;
boardFlipped = false;
scoreWhite = 0;
scoreBlack = 0;

createParticles();
updateTimerDisplay();
initGame();