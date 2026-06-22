# ═══════════════════════════════════════════════════════
#  Chess Master — chess.py
#  Python Flask Backend: Game Logic + AI Engine
#  AI: Minimax + Alpha-Beta Pruning + Piece-Square Tables
# ═══════════════════════════════════════════════════════

from flask import Flask, request, jsonify, render_template, send_from_directory
from flask_cors import CORS
import math
import os

app = Flask(__name__, static_folder='static', template_folder='.')
CORS(app)

# ─── Piece Values ────────────────────────────────────────
PIECE_VAL = {
    'p': 100, 'n': 320, 'b': 330,
    'r': 500, 'q': 900, 'k': 20000
}

# ─── Piece-Square Tables (White perspective) ─────────────
PST = {
    'p': [
        [  0,  0,  0,  0,  0,  0,  0,  0],
        [ 50, 50, 50, 50, 50, 50, 50, 50],
        [ 10, 10, 20, 30, 30, 20, 10, 10],
        [  5,  5, 10, 27, 27, 10,  5,  5],
        [  0,  0,  0, 25, 25,  0,  0,  0],
        [  5, -5,-10,  0,  0,-10, -5,  5],
        [  5, 10, 10,-25,-25, 10, 10,  5],
        [  0,  0,  0,  0,  0,  0,  0,  0]
    ],
    'n': [
        [-50,-40,-30,-30,-30,-30,-40,-50],
        [-40,-20,  0,  0,  0,  0,-20,-40],
        [-30,  0, 10, 15, 15, 10,  0,-30],
        [-30,  5, 15, 20, 20, 15,  5,-30],
        [-30,  0, 15, 20, 20, 15,  0,-30],
        [-30,  5, 10, 15, 15, 10,  5,-30],
        [-40,-20,  0,  5,  5,  0,-20,-40],
        [-50,-40,-30,-30,-30,-30,-40,-50]
    ],
    'b': [
        [-20,-10,-10,-10,-10,-10,-10,-20],
        [-10,  0,  0,  0,  0,  0,  0,-10],
        [-10,  0,  5, 10, 10,  5,  0,-10],
        [-10,  5,  5, 10, 10,  5,  5,-10],
        [-10,  0, 10, 10, 10, 10,  0,-10],
        [-10, 10, 10, 10, 10, 10, 10,-10],
        [-10,  5,  0,  0,  0,  0,  5,-10],
        [-20,-10,-10,-10,-10,-10,-10,-20]
    ],
    'r': [
        [  0,  0,  0,  0,  0,  0,  0,  0],
        [  5, 10, 10, 10, 10, 10, 10,  5],
        [ -5,  0,  0,  0,  0,  0,  0, -5],
        [ -5,  0,  0,  0,  0,  0,  0, -5],
        [ -5,  0,  0,  0,  0,  0,  0, -5],
        [ -5,  0,  0,  0,  0,  0,  0, -5],
        [ -5,  0,  0,  0,  0,  0,  0, -5],
        [  0,  0,  0,  5,  5,  0,  0,  0]
    ],
    'q': [
        [-20,-10,-10, -5, -5,-10,-10,-20],
        [-10,  0,  0,  0,  0,  0,  0,-10],
        [-10,  0,  5,  5,  5,  5,  0,-10],
        [ -5,  0,  5,  5,  5,  5,  0, -5],
        [  0,  0,  5,  5,  5,  5,  0, -5],
        [-10,  5,  5,  5,  5,  5,  0,-10],
        [-10,  0,  5,  0,  0,  0,  0,-10],
        [-20,-10,-10, -5, -5,-10,-10,-20]
    ],
    'k_mid': [
        [-30,-40,-40,-50,-50,-40,-40,-30],
        [-30,-40,-40,-50,-50,-40,-40,-30],
        [-30,-40,-40,-50,-50,-40,-40,-30],
        [-30,-40,-40,-50,-50,-40,-40,-30],
        [-20,-30,-30,-40,-40,-30,-30,-20],
        [-10,-20,-20,-20,-20,-20,-20,-10],
        [ 20, 20,  0,  0,  0,  0, 20, 20],
        [ 20, 30, 10,  0,  0, 10, 30, 20]
    ],
    'k_end': [
        [-50,-40,-30,-20,-20,-30,-40,-50],
        [-30,-20,-10,  0,  0,-10,-20,-30],
        [-30,-10, 20, 30, 30, 20,-10,-30],
        [-30,-10, 30, 40, 40, 30,-10,-30],
        [-30,-10, 30, 40, 40, 30,-10,-30],
        [-30,-10, 20, 30, 30, 20,-10,-30],
        [-30,-30,  0,  0,  0,  0,-30,-30],
        [-50,-30,-30,-30,-30,-30,-30,-50]
    ]
}

FILES = 'abcdefgh'
RANKS = '87654321'

# ─── Helper Functions ────────────────────────────────────
def is_white(p):
    return p != '.' and p.isupper()

def is_black(p):
    return p != '.' and p.islower()

def pcol(p):
    if is_white(p): return 'white'
    if is_black(p): return 'black'
    return None

def in_bounds(r, c):
    return 0 <= r < 8 and 0 <= c < 8

def clone_board(brd):
    return [row[:] for row in brd]

def find_king(brd, col):
    k = 'K' if col == 'white' else 'k'
    for r in range(8):
        for c in range(8):
            if brd[r][c] == k:
                return (r, c)
    return None

def sq_name(r, c):
    return FILES[c] + RANKS[r]

# ─── Raw Move Generation ─────────────────────────────────
def raw_moves(r, c, brd, ep):
    p = brd[r][c]
    if p == '.':
        return []

    col = pcol(p)
    t = p.lower()
    mv = []

    if t == 'p':
        d = -1 if col == 'white' else 1
        sr = 6 if col == 'white' else 1

        # Forward
        if in_bounds(r+d, c) and brd[r+d][c] == '.':
            mv.append((r+d, c))
            if r == sr and brd[r+2*d][c] == '.':
                mv.append((r+2*d, c))

        # Diagonal captures
        for dc in (-1, 1):
            if in_bounds(r+d, c+dc):
                target = brd[r+d][c+dc]
                if target != '.' and pcol(target) != col:
                    mv.append((r+d, c+dc))
                # En passant
                if ep and ep[0] == r+d and ep[1] == c+dc:
                    mv.append((r+d, c+dc))

    elif t == 'n':
        for dr, dc in [(-2,-1),(-2,1),(-1,-2),(-1,2),(1,-2),(1,2),(2,-1),(2,1)]:
            nr, nc = r+dr, c+dc
            if in_bounds(nr, nc):
                target = brd[nr][nc]
                if target == '.' or pcol(target) != col:
                    mv.append((nr, nc))

    elif t == 'k':
        for dr, dc in [(-1,-1),(-1,0),(-1,1),(0,-1),(0,1),(1,-1),(1,0),(1,1)]:
            nr, nc = r+dr, c+dc
            if in_bounds(nr, nc):
                target = brd[nr][nc]
                if target == '.' or pcol(target) != col:
                    mv.append((nr, nc))

    else:
        # Sliding pieces
        if t == 'r':
            dirs = [(0,1),(0,-1),(1,0),(-1,0)]
        elif t == 'b':
            dirs = [(1,1),(1,-1),(-1,1),(-1,-1)]
        else:  # queen
            dirs = [(0,1),(0,-1),(1,0),(-1,0),(1,1),(1,-1),(-1,1),(-1,-1)]

        for dr, dc in dirs:
            nr, nc = r+dr, c+dc
            while in_bounds(nr, nc):
                target = brd[nr][nc]
                if target == '.':
                    mv.append((nr, nc))
                else:
                    if pcol(target) != col:
                        mv.append((nr, nc))
                    break
                nr += dr
                nc += dc

    return mv

# ─── Check Detection ─────────────────────────────────────
def in_check(brd, col, ep):
    kpos = find_king(brd, col)
    if not kpos:
        return False
    kr, kc = kpos
    opp = 'black' if col == 'white' else 'white'

    for r in range(8):
        for c in range(8):
            if pcol(brd[r][c]) == opp:
                for mr, mc in raw_moves(r, c, brd, ep):
                    if mr == kr and mc == kc:
                        return True
    return False

# ─── Legal Move Generation ───────────────────────────────
def legal_moves(r, c, brd, ep, cas):
    p = brd[r][c]
    col = pcol(p)
    lm = []

    for nr, nc in raw_moves(r, c, brd, ep):
        nb = clone_board(brd)
        # En passant removal
        if p.lower() == 'p' and nb[nr][nc] == '.' and c != nc:
            nb[r][nc] = '.'
        nb[nr][nc] = p
        nb[r][c] = '.'
        if not in_check(nb, col, None):
            lm.append((nr, nc))

    # Castling
    if p.lower() == 'k' and not in_check(brd, col, ep):
        row = 7 if col == 'white' else 0
        if r == row and c == 4:
            # Kingside
            wk_key = 'wK' if col == 'white' else 'bK'
            if cas.get(wk_key) and brd[row][5] == '.' and brd[row][6] == '.':
                nb1 = clone_board(brd); nb1[row][5] = p; nb1[row][4] = '.'
                nb2 = clone_board(brd); nb2[row][6] = p; nb2[row][4] = '.'
                if not in_check(nb1, col, None) and not in_check(nb2, col, None):
                    lm.append((row, 6))

            # Queenside
            wq_key = 'wQ' if col == 'white' else 'bQ'
            if cas.get(wq_key) and brd[row][3] == '.' and brd[row][2] == '.' and brd[row][1] == '.':
                nb1 = clone_board(brd); nb1[row][3] = p; nb1[row][4] = '.'
                nb2 = clone_board(brd); nb2[row][2] = p; nb2[row][4] = '.'
                if not in_check(nb1, col, None) and not in_check(nb2, col, None):
                    lm.append((row, 2))

    return lm

# ─── Has Any Legal Move ───────────────────────────────────
def has_any_move(col, brd, ep, cas):
    for r in range(8):
        for c in range(8):
            if pcol(brd[r][c]) == col:
                if legal_moves(r, c, brd, ep, cas):
                    return True
    return False

# ─── Apply Move ───────────────────────────────────────────
def apply_move(fr, fc, tr, tc, brd, ep, cas, promo=None):
    nb = clone_board(brd)
    ncas = dict(cas)
    p = nb[fr][fc]

    captured = nb[tr][tc]
    is_ep = p.lower() == 'p' and nb[tr][tc] == '.' and fc != tc
    is_castle = p.lower() == 'k' and abs(fc - tc) == 2

    # En passant capture
    if is_ep:
        captured = nb[fr][tc]
        nb[fr][tc] = '.'

    # Castling rook move
    if is_castle:
        if fc == 4 and tc == 6:
            nb[fr][5] = nb[fr][7]; nb[fr][7] = '.'
        if fc == 4 and tc == 2:
            nb[fr][3] = nb[fr][0]; nb[fr][0] = '.'

    # Update castling rights
    if p == 'K': ncas['wK'] = ncas['wQ'] = False
    if p == 'k': ncas['bK'] = ncas['bQ'] = False
    if fr == 7 and fc == 7: ncas['wK'] = False
    if fr == 7 and fc == 0: ncas['wQ'] = False
    if fr == 0 and fc == 7: ncas['bK'] = False
    if fr == 0 and fc == 0: ncas['bQ'] = False

    # New en passant square
    new_ep = None
    if p.lower() == 'p' and abs(tr - fr) == 2:
        new_ep = ((fr + tr) // 2, fc)

    # Move piece
    nb[tr][tc] = p
    nb[fr][fc] = '.'

    # Pawn promotion
    needs_promo = p.lower() == 'p' and (tr == 0 or tr == 7)
    if needs_promo:
        if promo:
            nb[tr][tc] = promo.upper() if is_white(p) else promo.lower()
        else:
            # AI auto-promotes to queen
            nb[tr][tc] = 'Q' if is_white(p) else 'q'

    return {
        'board': nb,
        'ep': new_ep,
        'cas': ncas,
        'captured': captured,
        'is_ep': is_ep,
        'is_castle': is_castle,
        'needs_promo': needs_promo
    }

# ─── Board Evaluation ────────────────────────────────────
def is_endgame(brd):
    queens = sum(1 for r in range(8) for c in range(8) if brd[r][c].lower() == 'q')
    minors = sum(1 for r in range(8) for c in range(8) if brd[r][c].lower() in ('n','b','r'))
    return queens == 0 or (queens <= 2 and minors <= 2)

def eval_pawn_structure(brd):
    score = 0
    white_pawns = []
    black_pawns = []
    file_counts = [0] * 8

    for r in range(8):
        for c in range(8):
            if brd[r][c] == 'P':
                white_pawns.append((r, c))
                file_counts[c] += 1
            elif brd[r][c] == 'p':
                black_pawns.append((r, c))

    # Doubled pawns penalty
    for f in file_counts:
        if f > 1:
            score -= 15 * (f - 1)

    # Passed pawn bonus
    for r, c in white_pawns:
        is_passed = not any(abs(bc - c) <= 1 and br < r for br, bc in black_pawns)
        if is_passed:
            score += (7 - r) * 8

    return score

def eval_board(brd):
    score = 0
    endgame = is_endgame(brd)

    for r in range(8):
        for c in range(8):
            p = brd[r][c]
            if p == '.':
                continue

            t = p.lower()
            white = is_white(p)
            val = PIECE_VAL.get(t, 0)

            # Piece-square table
            pst_row = r if white else 7 - r
            if t == 'k':
                pst = PST['k_end'][pst_row][c] if endgame else PST['k_mid'][pst_row][c]
            else:
                pst = PST.get(t, [[0]*8]*8)[pst_row][c]

            # Mobility bonus
            mobility = len(raw_moves(r, c, brd, None)) * 2

            if white:
                score += val + pst + mobility
            else:
                score -= val + pst + mobility

    score += eval_pawn_structure(brd)
    return score

# ─── Move Ordering ───────────────────────────────────────
def order_moves(moves, brd):
    def move_score(mv):
        fr, fc, tr, tc = mv
        target = brd[tr][tc]
        
        if target != '.':
            return PIECE_VAL.get(target.lower(), 0)
        return 0
    return sorted(moves, key=move_score, reverse=True)

# ─── Get All Moves ────────────────────────────────────────
def get_all_moves(col, brd, ep, cas):
    moves = []
    for r in range(8):
        for c in range(8):
            if pcol(brd[r][c]) == col:
                for nr, nc in legal_moves(r, c, brd, ep, cas):
                    moves.append((r, c, nr, nc))
    return moves

# ─── Minimax + Alpha-Beta Pruning ────────────────────────
def minimax(brd, depth, alpha, beta, is_max, ep, cas):
    if depth == 0:
        return eval_board(brd)

    col = 'black' if is_max else 'white'
    moves = get_all_moves(col, brd, ep, cas)
    moves = order_moves(moves, brd)

    if not moves:
        if in_check(brd, col, ep):
            return -99999 if is_max else 99999
        return 0  # Stalemate

    if is_max:
        best = -math.inf
        for fr, fc, tr, tc in moves:
            result = apply_move(fr, fc, tr, tc, brd, ep, cas)
            score = minimax(result['board'], depth-1, alpha, beta, False, result['ep'], result['cas'])
            best = max(best, score)
            alpha = max(alpha, best)
            if beta <= alpha:
                break  # Beta cutoff
        return best
    else:
        best = math.inf
        for fr, fc, tr, tc in moves:
            result = apply_move(fr, fc, tr, tc, brd, ep, cas)
            score = minimax(result['board'], depth-1, alpha, beta, True, result['ep'], result['cas'])
            best = min(best, score)
            beta = min(beta, best)
            if beta <= alpha:
                break  # Alpha cutoff
        return best

# ─── AI Config ───────────────────────────────────────────
AI_CONFIG = {
    1: {'depth': 1},   # Novice
    2: {'depth': 3},   # Expert
    3: {'depth': 4},   # Master
}

# ═══════════════════════════════════════════════════════
#  FLASK API ROUTES
# ═══════════════════════════════════════════════════════

@app.route('/')
def index():
    return send_from_directory('.', 'index.html')

@app.route('/<path:filename>')
def static_files(filename):
    return send_from_directory('.', filename)

# ─── Get Legal Moves ─────────────────────────────────────
@app.route('/legal-moves', methods=['POST'])
def get_legal_moves():
    """
    Returns all legal moves for a piece at (r, c)
    Input: { board, r, c, enPassant, castling }
    Output: { moves: [[r,c], ...] }
    """
    data = request.get_json()
    brd = data['board']
    r = data['r']
    c = data['c']
    ep = data.get('enPassant')
    cas = data.get('castling', {'wK':True,'wQ':True,'bK':True,'bQ':True})

    if ep:
        ep = tuple(ep)

    moves = legal_moves(r, c, brd, ep, cas)
    return jsonify({'moves': [list(m) for m in moves]})

# ─── Validate Move ────────────────────────────────────────
@app.route('/validate-move', methods=['POST'])
def validate_move():
    """
    Validates and applies a move
    Input: { board, from:[r,c], to:[r,c], enPassant, castling, promotion }
    Output: { valid, board, enPassant, castling, inCheck, captured, isPromotion, isCastle }
    """
    data = request.get_json()
    brd = data['board']
    fr, fc = data['from']
    tr, tc = data['to']
    ep = data.get('enPassant')
    cas = data.get('castling', {'wK':True,'wQ':True,'bK':True,'bQ':True})
    promo = data.get('promotion')

    if ep:
        ep = tuple(ep)

    # Check if move is legal
    piece_moves = legal_moves(fr, fc, brd, ep, cas)
    if (tr, tc) not in piece_moves:
        return jsonify({'valid': False, 'error': 'Illegal move'})

    # Apply move
    result = apply_move(fr, fc, tr, tc, brd, ep, cas, promo)
    nb = result['board']
    new_ep = result['ep']
    new_cas = result['cas']

    # Determine turn
    piece = brd[fr][fc]
    col = pcol(piece)
    new_turn = 'black' if col == 'white' else 'white'

    # Check status
    is_in_check = in_check(nb, new_turn, new_ep)
    is_checkmate = is_in_check and not has_any_move(new_turn, nb, new_ep, new_cas)
    is_stalemate = not is_in_check and not has_any_move(new_turn, nb, new_ep, new_cas)

    return jsonify({
        'valid': True,
        'board': nb,
        'enPassant': list(new_ep) if new_ep else None,
        'castling': new_cas,
        'captured': result['captured'],
        'isCastle': result['is_castle'],
        'isEnPassant': result['is_ep'],
        'isPromotion': result['needs_promo'],
        'inCheck': is_in_check,
        'isCheckmate': is_checkmate,
        'isStalemate': is_stalemate,
        'turn': new_turn
    })

# ─── AI Move ─────────────────────────────────────────────
@app.route('/ai-move', methods=['POST'])
def ai_move():
    """
    Returns best AI move for black
    Input: { board, enPassant, castling, difficulty }
    Output: { move:[fr,fc,tr,tc], board, enPassant, castling, inCheck, isCheckmate, isStalemate }
    """
    data = request.get_json()
    brd = data['board']
    ep = data.get('enPassant')
    cas = data.get('castling', {'wK':True,'wQ':True,'bK':True,'bQ':True})
    diff = int(data.get('difficulty', 2))

    if ep:
        ep = tuple(ep)

    depth = AI_CONFIG.get(diff, AI_CONFIG[2])['depth']

    # Get all moves
    moves = get_all_moves('black', brd, ep, cas)
    moves = order_moves(moves, brd)

    if not moves:
        return jsonify({'move': None})

    best_score = -math.inf
    best_move = None

    for fr, fc, tr, tc in moves:
        result = apply_move(fr, fc, tr, tc, brd, ep, cas)
        score = minimax(result['board'], depth-1, -math.inf, math.inf, False,
                        result['ep'], result['cas'])

        if score > best_score or best_move is None:
            best_score = score
            best_move = (fr, fc, tr, tc)

    if not best_move:
        return jsonify({'move': None})

    fr, fc, tr, tc = best_move
    result = apply_move(fr, fc, tr, tc, brd, ep, cas)
    nb = result['board']
    new_ep = result['ep']
    new_cas = result['cas']

    # Check status after AI move
    is_in_check = in_check(nb, 'white', new_ep)
    is_checkmate = is_in_check and not has_any_move('white', nb, new_ep, new_cas)
    is_stalemate = not is_in_check and not has_any_move('white', nb, new_ep, new_cas)

    return jsonify({
        'move': list(best_move),
        'board': nb,
        'enPassant': list(new_ep) if new_ep else None,
        'castling': new_cas,
        'captured': result['captured'],
        'isCastle': result['is_castle'],
        'isPromotion': result['needs_promo'],
        'inCheck': is_in_check,
        'isCheckmate': is_checkmate,
        'isStalemate': is_stalemate
    })

# ─── Check Status ─────────────────────────────────────────
@app.route('/check-status', methods=['POST'])
def check_status():
    """
    Returns game status for given board
    Input: { board, turn, enPassant, castling }
    Output: { inCheck, isCheckmate, isStalemate }
    """
    data = request.get_json()
    brd = data['board']
    turn = data.get('turn', 'white')
    ep = data.get('enPassant')
    cas = data.get('castling', {'wK':True,'wQ':True,'bK':True,'bQ':True})

    if ep:
        ep = tuple(ep)

    is_in_check = in_check(brd, turn, ep)
    any_move = has_any_move(turn, brd, ep, cas)

    return jsonify({
        'inCheck': is_in_check,
        'isCheckmate': is_in_check and not any_move,
        'isStalemate': not is_in_check and not any_move
    })

# ─── Run ─────────────────────────────────────────────────
if __name__ == '__main__':
    print("♛ Chess Master Server Starting...")
    print("   Open: http://127.0.0.1:5000")
    print("   Press Ctrl+C to stop")
    app.run(host='127.0.0.1', port=5000, debug=False)