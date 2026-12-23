// Copied by script from the Lean source of connect4-lean. `rests` is the dependency graph Lean
// reports for these theorems, leaving out arrows that follow from others.
window.C4_PROOF = [
 {
  "id": "seven",
  "col": 1,
  "row": 0,
  "label": "Bot wins on 7 by 6",
  "theorem": "unbeatable_7x6",
  "kind": "",
  "reading": "On the standard board, the bot moves first and beats every opponent.",
  "statement": "theorem unbeatable_7x6 : Wins botMove .first (.start : Position 7 6)",
  "file": "Headline.lean",
  "rests": [
   "runbook",
   "book",
   "wins"
  ]
 },
 {
  "id": "six",
  "col": 3,
  "row": 0,
  "label": "Bot wins on 6 by 4",
  "theorem": "unbeatable_6x4",
  "kind": "",
  "reading": "On the small board, the bot lets you go first and still beats every opponent.",
  "statement": "theorem unbeatable_6x4 : Wins botMove .second (.start : Position 6 4)",
  "file": "Headline.lean",
  "rests": [
   "wins",
   "solve",
   "run6"
  ]
 },
 {
  "id": "runbook",
  "col": 0,
  "row": 1,
  "label": "The book passes",
  "theorem": "openings_checked",
  "kind": "run",
  "reading": "Lean ran the checker on all 398 opening positions, and it said yes to every one.",
  "statement": "theorem openings_checked : Book.check 7 6 openings 10 = true",
  "file": "Headline.lean",
  "rests": []
 },
 {
  "id": "book",
  "col": 1,
  "row": 1,
  "label": "Passing means right",
  "theorem": "Book.valid_of_check",
  "kind": "",
  "reading": "If an opening book passes the checker, every position in it really is won for the bot. An entry can only lean on positions further into the game, so there is no circular reasoning.",
  "statement": "theorem Book.valid_of_check (hf : Fits w h) {lines : List String} {groups : Nat}\n    (hok : check w h lines groups = true) : (ofLines w h lines).Valid w h",
  "file": "Book.lean",
  "rests": [
   "mirror",
   "search"
  ]
 },
 {
  "id": "wins",
  "col": 2,
  "row": 1,
  "label": "A won game stays won",
  "theorem": "playWith_wins_from",
  "kind": "",
  "reading": "From any position that is winning for the bot, it wins against every sequence of replies. The proof is an induction over the rest of the game.",
  "statement": "theorem playWith_wins_from (hf : Fits w h) {book : Book} (hbook : book.Valid w h) (me : Player)\n    {p : Position w h} (hp : p.WellFormed) (hv : valueTo me p = 1) :\n    Wins (playWith book) me p",
  "file": "Bot.lean",
  "rests": [
   "keeps"
  ]
 },
 {
  "id": "solve",
  "col": 3,
  "row": 1,
  "label": "The solver is right",
  "theorem": "solve_eq_value",
  "kind": "",
  "reading": "The fast solver returns exactly the value that the slow, readable definition gives.",
  "statement": "theorem solve_eq_value (hf : Fits w h) {p : Position w h} (hp : p.WellFormed) :\n    solve p = value p",
  "file": "Cache.lean",
  "rests": [
   "search"
  ]
 },
 {
  "id": "run6",
  "col": 4,
  "row": 1,
  "label": "6 by 4 is lost for you",
  "theorem": "solve_6x4",
  "kind": "run",
  "reading": "Lean ran the solver on the empty 6 by 4 board. The answer was -1: against perfect play, whoever goes first loses.",
  "statement": "theorem solve_6x4 : solve (.start : Position 6 4) = -1",
  "file": "Headline.lean",
  "rests": []
 },
 {
  "id": "mirror",
  "col": 0,
  "row": 2,
  "label": "Mirror images match",
  "theorem": "value_mirror",
  "kind": "",
  "reading": "A position and its mirror image have the same value, so the opening book only needs one of the two.",
  "statement": "theorem value_mirror {p : Position w h} (hp : p.WellFormed) : value p.mirror = value p",
  "file": "Symmetry.lean",
  "rests": [
   "best"
  ]
 },
 {
  "id": "keeps",
  "col": 2,
  "row": 2,
  "label": "Nothing given away",
  "theorem": "playWith_keeps_value",
  "kind": "",
  "reading": "The bot’s move is always legal. If its opening book is right, the move leaves you with exactly the opposite of what the bot had.",
  "statement": "theorem playWith_keeps_value (hf : Fits w h) (book : Book) {p : Position w h} (hp : p.WellFormed)\n    (ho : ¬p.isOver) :\n    ∃ c ∈ p.legalMoves, playWith book p = some c ∧\n      (book.Valid w h → value (p.play c) = -value p)",
  "file": "Bot.lean",
  "rests": [
   "search"
  ]
 },
 {
  "id": "search",
  "col": 2,
  "row": 3,
  "label": "The search is right",
  "theorem": "search_spec",
  "kind": "",
  "reading": "Start the search with any cache that contains no false entries. It returns a true answer or a true bound, and the cache still contains no false entries.",
  "statement": "theorem search_spec (hf : Fits w h) {bb : Bitboard w h} {p : Position w h}\n    (hb : Represents bb p) {t : Cache} (ht : t.Valid w h)\n    {fuel : Nat} (hfuel : p.emptyCells < fuel) (a b : Int) (hab : a < b) :\n    let (r, t') := search fuel a b bb t\n    t'.Valid w h ∧ Approx a b r (value p)",
  "file": "Cache.lean",
  "rests": [
   "cache",
   "hopeless",
   "loop"
  ]
 },
 {
  "id": "cache",
  "col": 1,
  "row": 4,
  "label": "The cache never lies",
  "theorem": "Cache.Valid.store",
  "kind": "",
  "reading": "Storing a true bound keeps every entry in the cache true.",
  "statement": "theorem Cache.Valid.store {t : Cache} (ht : t.Valid w h) (hf : Fits w h) {b : Bitboard w h}\n    {p : Position w h} (hb : Represents b p) {lo hi : Int} (hlo : -1 ≤ lo) (hhi : hi ≤ 1)\n    (h1 : lo ≤ value p) (h2 : value p ≤ hi) : (t.store b.key lo hi).Valid w h",
  "file": "Cache.lean",
  "rests": [
   "key"
  ]
 },
 {
  "id": "hopeless",
  "col": 2,
  "row": 4,
  "label": "Safe to skip",
  "theorem": "value_of_hopeless_move",
  "kind": "",
  "reading": "A move that leaves the opponent a winning reply is lost, so skipping it can’t change the answer.",
  "statement": "theorem value_of_hopeless_move (hf : Fits w h) (hb : Represents b p) {c : Fin w}\n    (hc : c ∈ p.legalMoves) (hnow : (p.play c).hasFour p.turn = false)\n    (hbad : (danger b &&& b.landing &&& (b.landing &&& column h c)) ≠ danger b &&& b.landing ∨\n      ((danger b >>> 1) &&& (b.landing &&& column h c)) ≠ 0) :\n    value (p.play c) = 1",
  "file": "Threats.lean",
  "rests": [
   "best",
   "threats"
  ]
 },
 {
  "id": "loop",
  "col": 3,
  "row": 4,
  "label": "Stopping early is safe",
  "theorem": "scanCached_spec",
  "kind": "",
  "reading": "If every child search keeps its promise, so does the loop that tries the moves one by one and stops early.",
  "statement": "theorem scanCached_spec {α : Type} (good : Cache → Prop)\n    (eval : Int → Int → α → Cache → Int × Cache) (v : α → Int) (a b : Int)\n    (hab : a < b) (moves : List α)\n    (h : ∀ c ∈ moves, ∀ a' b' t, a' < b' → good t →\n      good (eval a' b' c t).2 ∧ Approx a' b' (eval a' b' c t).1 (v c))\n    (sofar : Int) (hs : -1 ≤ sofar) (t : Cache) (ht : good t) :\n    good (scanCached eval a b sofar moves t).2 ∧\n      Approx a b (scanCached eval a b sofar moves t).1\n        (max sofar (best (moves.map fun c => -v c)))",
  "file": "Cache.lean",
  "rests": []
 },
 {
  "id": "key",
  "col": 1,
  "row": 5,
  "label": "One key, one value",
  "theorem": "value_eq_of_key_eq",
  "kind": "",
  "reading": "Two positions with the same key have the same value. A hash couldn’t promise that, so the cache compares full keys.",
  "statement": "theorem value_eq_of_key_eq (hf : Fits w h) {b' : Bitboard w h} {p' : Position w h}\n    (hb : Represents b p) (hb' : Represents b' p') (hk : b.key = b'.key) :\n    value p = value p'",
  "file": "Bitboard.lean",
  "rests": [
   "best",
   "bitboards"
  ]
 },
 {
  "id": "threats",
  "col": 2,
  "row": 5,
  "label": "Spotting threats",
  "theorem": "play_wins",
  "kind": "",
  "reading": "A move makes four in a row exactly when there was a line already or the disc lands on a threat cell.",
  "statement": "theorem play_wins (hf : Fits w h) (hb : Represents b p) {c : Fin w} (hc : c ∈ p.legalMoves) :\n    (p.play c).hasFour p.turn = (p.hasFour p.turn ||\n      bit (threats (.ofNat h) (.ofNat (h + 1)) (.ofNat (h + 2)) b.mine) (landingBit p c))",
  "file": "Threats.lean",
  "rests": [
   "bitboards"
  ]
 },
 {
  "id": "best",
  "col": 1,
  "row": 6,
  "label": "Move order is free",
  "theorem": "value_eq_best",
  "kind": "",
  "reading": "The value is the best over any list of legal moves, in any order, as long as every move left out is a losing one.",
  "statement": "theorem value_eq_best {p : Position w h} (hwon : p.hasFour p.turn.other = false)\n    (hfull : p.isFull = false) (moves : List (Fin w)) (hlegal : ∀ c ∈ moves, c ∈ p.legalMoves)\n    (hrest : ∀ c ∈ p.legalMoves, c ∈ moves ∨ value (p.play c) = 1) :\n    value p = best (moves.map fun c => -value (p.play c))",
  "file": "Value.lean",
  "rests": [
   "induction"
  ]
 },
 {
  "id": "bitboards",
  "col": 2,
  "row": 6,
  "label": "64-bit boards match",
  "theorem": "lastMoverWon_eq",
  "kind": "",
  "reading": "The fast board sees a win exactly when the readable board does. Sister theorems cover legal moves, playing a move and full boards.",
  "statement": "theorem lastMoverWon_eq (hf : Fits w h) (hb : Represents b p) :\n    b.lastMoverWon = p.hasFour p.turn.other",
  "file": "Bitboard.lean",
  "rests": []
 },
 {
  "id": "induction",
  "col": 1,
  "row": 7,
  "label": "Every game ends",
  "theorem": "Position.emptyCells_play",
  "kind": "",
  "reading": "Every move uses up an empty cell, so games can’t go on forever. Most of the other proofs count down on this number.",
  "statement": "theorem Position.emptyCells_play {p : Position w h} {c : Fin w} (hc : c ∈ p.legalMoves) :\n    (p.play c).emptyCells < p.emptyCells",
  "file": "Spec.lean",
  "rests": []
 }
];

// The opening book for 7 by 6, from Connect4/Openings.lean. Each entry is a game so far, one digit
// per move, ending with the bot's move.
window.C4_BOOK = "4 414 422 436 444 41434 41444 42213 42224 42235 42244 42254 42264 42274 43615 43625 43637 43647 43654 43667 43676 44414 44424 44434 44444 4143444 4144414 4144424 4144434 4144445 4144454 4144464 4144474 4221315 4221336 4221345 4221363 4222433 4222444 4222454 4222464 4222474 4223536 4223544 4223554 4223563 4223573 4224414 4224424 4224434 4224444 4224454 4224464 4224474 4225414 4225444 4225454 4225464 4226444 4226474 4227433 4227444 4227474 4361573 4362576 4363756 4364754 4365444 4366753 4367616 4367636 4367664 4367676 4441443 4442444 4442464 4443434 4443443 4444413 4444433 4444443 414441411 414441424 414441433 414441455 414441464 414441474 414442425 414442433 414442454 414442464 414442474 414443433 414443454 414443464 414443474 414444537 414445455 414445464 414446464 422131563 422133653 422134564 422245445 422246444 422247444 422353673 422354447 422355444 422356343 422356353 422357344 422357353 422441444 422444414 422444422 422444434 422444445 422444455 422444466 422444473 422447441 422541445 422544414 422545444 422546445 422644414 422647444 422743344 422743374 422744414 422747444 436157314 436157353 436157363 436157374 436257656 436375665 436544414 436544424 436544433 436544442 436544454 436544464 436544474 436675313 436675323 436675335 436675344 436675357 436675366 436675375 436761663 436763663 436766414 436766424 436766434 436766447 436766474 436767666 444144355 444244427 444244435 444244462 444244473 444246443 444343446 444344314 444344323 444344337 444344362 444344373 444441326 444441355 444441366 444443314 444443324 444443333 444443364 41444141114 41444141124 41444141155 41444141164 41444142425 41444142455 41444142462 41444145554 41444145564 41444146466 41444147455 41444147472 41444245422 41444246425 41444246465 41444246472 41444247425 41444343315 41444343325 41444343354 41444343374 41444545513 41444545555 41444546455 41444546463 42213365336 42213456445 42224744474 42235367332 42235444765 42235734443 42244144465 42244441413 42244441422 42244441433 42244441462 42244441473 42244442226 42244442234 42244442245 42244442255 42244442266 42244442273 42244443462 42244443472 42244444573 42244446615 42244446634 42244446643 42244447334 42244447352 42244447375 42254144514 42254144564 42254544455 42254644556 42274334432 42274337444 42274441414 42274744477 43615731446 43615735313 43615735335 43615735373 43615736337 43615737446 43625765665 43654441434 43654443314 43654443334 43654443342 43654443364 43654443374 43654444213 43654444222 43654445474 43654447474 43667531333 43667535717 43667535727 43667535766 43667535773 43667536613 43667536636 43667536675 43667537516 43676166373 43676366314 43676366373 43676641443 43676642443 43676643444 43676644746 43676647444 43676766613 43676766623 43676766633 43676766663 43676766677 44434431435 44434431473 44444132652 44444135555 44444136614 44444136622 44444136634 44444136653 44444136666 44444136675 44444226614 44444333336 44444333363 44444336436 44444336463 44444336473 4144414111455 4144414115554 4144414116455 4144414116462 4144414556466 4144414646611 4144414646625 4144414646662 4144414747233 4224444141311 4224444141322 4224444141362 4224444142222 4224444142266 4224444142273 4224444143322 4224444147363 4224444223426 4224444223463 4224444223472 4224444226626 4224444226643 4224444226654 4224444226666 4224444226674 4224444227334 4224444227355 4224444227366 4224444457366 4224444661514 4224444661554 4224444661574 4224444663422 4224444664362 4224444737566 4227433443274 4227433744433 4227433744477 4361573531335 4361573537335 4361573633711 4361573633737 4365444331434 4365444333432 4365444422266 4365444547475 4366753571773 4366753572773 4366753576636 4367636631443 4367664244336 4367664244374 4367676661333 4367676661377 4367676662333 4367676662377 4367676666333 4367676666377 4444413265222 4444413661422 4444413661466 4444413662222 4444413662234 4444413662262 4444413663466 4444413666622 4444413666675 4444413667522 4444422141326 4444422227374 4444422661462 4444422736662 4444433333676 414441455646662 422444414131126 422444414226622 422444414226666 422444414226673 422444422666626 422444422667422 422444422733466 422444422736626 422444422736666 422444422737566 422444466151422 422444466152226 422444466152274 422444466155422 422444473756662 422444473756677 422743374443331 422743374443377 436157363373777 436767666233377 444441366222226 444441366222266 444441366223422 444441366667522 444442214131122 444442273667422 444442273667477 42244447375667762 42274337444337731 43676766623337737";
