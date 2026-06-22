# ♛ Chess Master — Play vs AI

> A fully-featured chess game with a **Python Flask backend** and beautiful HTML/CSS/JS frontend. Full international chess rules, smart AI engine, and stunning UI design.

![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-000000?style=for-the-badge&logo=flask&logoColor=white)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)

---

## ✨ Features

### 🎮 Game Modes
- **Player vs AI** — Challenge our Python-powered minimax engine
- **Player vs Player** — Play with a friend on the same device

### 🤖 AI Engine (Python)
- **3 Difficulty Levels** — Novice (ELO ~800), Expert (ELO ~1200), Master (ELO ~1800)
- **Minimax Algorithm** with Alpha-Beta Pruning (depth 1–4)
- **Piece-Square Tables** for positional intelligence
- **Move Ordering** — captures evaluated first for faster search
- **Pawn Structure Evaluation** — doubled & passed pawns
- **Endgame Detection** — King strategy changes in endgame

### ♟ Full International Chess Rules
- ✅ Castling (Kingside & Queenside)
- ✅ En Passant
- ✅ Pawn Promotion (Queen, Rook, Bishop, Knight)
- ✅ Check & Checkmate detection
- ✅ Stalemate detection
- ✅ All legal move validation

### 🎨 UI & Design
- **Emerald Royal theme** — Deep navy + emerald + gold
- **Light / Dark mode** toggle
- **Animated particle** background
- **Drag-and-drop** piece movement
- **Move highlights** — selected, valid moves, last move
- **King flashes red** in check
- **Smooth animations** throughout
- **Fully responsive** — mobile, tablet, desktop

### 🔊 Sound Effects (Web Audio API)
- Move, capture, check, castle, promote, win, lose sounds
- No audio files needed — generated in browser
- Toggle on/off anytime

### ⏱ Time Controls
- 3-minute blitz | 10-minute rapid | Unlimited
- Low-time warning with red blinking animation

### 📋 Tools
- **Undo move** — undoes 2 moves in AI mode
- **Flip board** — view from Black's side
- **Move history** with chess notation
- **Captured pieces** display
- **Score tracker** across games
- **Keyboard shortcuts**

---

## 🚀 How to Run

### Step 1 — Install Python dependencies
```bash
python -m venv .venv
.venv\Scripts\activate        # Windows
# source .venv/bin/activate   # Mac/Linux
pip install -r requirements.txt
```

### Step 2 — Start the Python server
```bash
python chess.py
```

### Step 3 — Open in browser
```
http://127.0.0.1:5000
```

That's it! The Python server serves both the game and the AI. 🎉

---

## 📁 File Structure

```
chess-master/
├── chess.py          # 🐍 Python backend — Flask server + AI engine
├── index.html        # 🎨 Game UI — layout & structure
├── style.css         # ✨ Stylesheet — Emerald Royal theme
├── game.js           # 🎮 Frontend logic — talks to Python API
├── requirements.txt  # 📦 Python dependencies
└── README.md         # 📖 This file
```

---

## 🧠 How the AI Works (Python)

The AI runs entirely in **Python** using the **Minimax algorithm** with **Alpha-Beta Pruning**:

1. **Generates all legal moves** for the AI (Black pieces)
2. **Simulates each move** recursively up to depth 4
3. **Evaluates positions** using:
   - Material value (Queen=900, Rook=500, Bishop/Knight=330/320, Pawn=100)
   - Piece-Square Tables — positional bonuses for every piece
   - Mobility — rewards pieces with more available moves
   - Pawn structure — penalizes doubled pawns, rewards passed pawns
   - King safety — different tables for middlegame vs endgame
4. **Alpha-Beta Pruning** cuts off impossible branches — ~10x faster
5. **Move Ordering** evaluates captures first — improves pruning efficiency

| Level  | Depth | ELO  |
|--------|-------|------|
| Novice | 1 ply | ~800 |
| Expert | 3 ply | ~1200|
| Master | 4 ply | ~1800|

---

## 🌐 API Endpoints (Flask)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | Serves the game |
| `/legal-moves` | POST | Returns legal moves for a piece |
| `/validate-move` | POST | Validates and applies a move |
| `/ai-move` | POST | Returns best AI move |
| `/check-status` | POST | Returns check/checkmate/stalemate status |

---

## ⌨️ Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Ctrl+Z` | Undo move |
| `Esc` | Deselect piece |
| `Ctrl+N` | New game |

---

*Built with ♟ Python + Flask + HTML + CSS + JavaScript*