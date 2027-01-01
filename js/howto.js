import { el, openDialog } from './ui.js';
import { START_CASH, START_PAY, DOCK_FEE, MAX_HOUSES, FERRY_RENT } from '../games/harborrow/board.js';

// The rules as each game really plays them. A line of text is a paragraph, and a list is bullets.
export const RULES = {
  solitaire: {
    Goal: 'Move all 52 cards to the four piles at the top, one for each suit, in order from ace up to king.',
    'Moving cards': [
      'In the seven columns, build down in alternating colors. A red 6 goes on a black 7.',
      'You can move a run of face-up cards together.',
      'When you uncover a face-down card, it turns over.',
      'Only a king, or a run that starts with one, can go in an empty column.',
      'Tap the deck to turn over one card. You can play the top one.',
      'When the deck runs out, tap it to go through the cards again, as often as you like.',
      'You can drag the top card of a suit pile back to a column if you need it.',
    ],
    Controls: ['Tap a card to send it to a good spot, or drag it where you want it.', 'Undo takes back your last move.', 'Once the draw pile is used up and every card is face up, the rest go home by themselves.'],
    'Good to know': 'Some deals can’t be won, even with perfect play.',
  },
  freecell: {
    Goal: 'Move all 52 cards to the four suit piles at the top right, in order from ace up to king.',
    'Moving cards': [
      'Every card starts face up in eight columns.',
      'In the columns, build down in alternating colors. A red 6 goes on a black 7.',
      'The four free spaces at the top left hold one card each, any card you like.',
      'Any card can go in an empty column.',
      'You can move a run of cards together if you have room. With no empty columns, that’s one card plus one for each empty free space. Each empty column doubles it, not counting the one you’re moving to.',
    ],
    Controls: ['Tap a card to send it to a good spot, or drag it where you want it.', 'Undo takes back your last move.', 'Once every column runs from high to low, the rest of the cards go home by themselves.'],
    'Good to know': 'Nearly every deal can be won, so plan ahead and keep the free spaces open.',
  },
  dungeondeck: {
    Goal: 'Face every card in the dungeon and come out alive.',
    'The cards': [
      'You start with 20 health, and it can never go higher.',
      'Clubs and spades are monsters. Each one hits for its number. A jack is 11, a queen 12, a king 13 and an ace 14.',
      'Diamonds are weapons. Taking one replaces the weapon you have.',
      'Hearts are potions. They give back health, but only the first one in each room works.',
    ],
    'In each room': [
      'Four cards are laid out. You face three, one at a time, in any order. The fourth stays for the next room.',
      'Before you touch a card, you can run. All four go to the bottom of the deck. You can’t run twice in a row.',
    ],
    'Fighting': [
      'With bare hands, you lose health equal to the monster’s number.',
      'With a weapon, take the weapon’s number off first. A 5 weapon against a 9 costs you 4.',
      'Every kill wears the weapon down. After that, it only works on monsters lower than the last one it beat.',
    ],
    Scoring: 'If you get out, your score is the health you have left. If you finish at full health and a potion was the last card, add its number. If you die, your score is minus the total of the monsters still in the dungeon.',
    Controls: 'Tap a card to see what you can do with it. Tap it again to do the first thing listed.',
    Credits: 'Based on Scoundrel, a card game by Zach Gage and Kurt Bieg.',
  },
  minesweeper: {
    Goal: 'Open every square that doesn’t hide a mine.',
    'How it works': [
      'A number tells you how many mines touch that square, counting all eight squares around it.',
      'A blank square touches no mines, so the squares around it open too.',
      'Your first square and the ones around it are always safe.',
      'If you open a mine, you lose.',
    ],
    Flags: [
      'Flag a square when you think it hides a mine. A flagged square can’t be opened by accident.',
      'Once you’ve placed as many flags as there are mines, you can tap “Open the rest”. If every flag is right, you win. If one is wrong, you hit a mine.',
    ],
    Controls: ['On a phone, tap to open and hold to flag.', 'With a mouse, click to open and right-click to flag.', 'Flag a square again to take the flag off.'],
  },
  sudoku: {
    Goal: 'Fill the grid so every row, every column and every 3 by 3 box has each number from 1 to 9 once.',
    'How to play': [
      'Tap a square, then tap a number.',
      'The numbers you start with can’t be changed.',
      'If a number repeats in a row, column or box, it’s marked so you can fix it.',
      'Turn on Notes to jot down small numbers that might fit. They clear themselves as you fill in squares.',
      'Erase clears the square you picked.',
    ],
    'Good to know': 'Every puzzle has exactly one answer, so you never have to guess.',
  },
  numberslide: {
    Goal: 'Join matching tiles to make bigger numbers. Try to reach 2048, then keep going.',
    'How to play': [
      'Swipe up, down, left or right, or use the arrow keys. Every tile slides that way as far as it can.',
      'When two tiles with the same number meet, they join into one worth double.',
      'A tile can only join once in each slide.',
      'After each slide, a new 2 appears, or sometimes a 4.',
    ],
    Scoring: 'Each time tiles join, you score the number on the new tile.',
    'The end': 'The game is over when the board is full and nothing can join.',
  },
  codebreaker: {
    Goal: 'Work out the secret code of four colored pegs within 10 tries.',
    'How to play': [
      'The phone can pick the code, or one player can set it while the other looks away.',
      'There are six colors, and a color can appear more than once.',
      'Pick four pegs, then tap Check. To take a peg out, tap it.',
    ],
    'Reading the clues': [
      '● means one peg is the right color in the right spot.',
      '○ means one peg is the right color in the wrong spot.',
      '“None” means none of those colors are in the code.',
      'The clues don’t tell you which pegs they’re about. That’s the puzzle!',
    ],
    'With a friend': 'Swap places after each game and see who needs fewer tries.',
  },
  checkers: {
    Goal: 'Take all of the other player’s pieces, or leave them with no move.',
    'Moving': [
      'Red goes first. Then take turns.',
      'Pieces move one square forward diagonally, onto an empty dark square.',
    ],
    'Jumping': [
      'If an enemy piece is diagonally in front of you and the square behind it is empty, jump over it to take it.',
      'If you can jump, you must. If there’s more than one jump, you choose.',
      'If the same piece can jump again after it lands, it has to keep going.',
    ],
    Kings: [
      'A piece that reaches the far side becomes a king, and your turn ends there.',
      'Kings move and jump one step at a time, both forward and backward.',
    ],
    'A draw': 'If both players make 40 king moves in a row with nothing taken, it’s a draw.',
    Controls: 'Drag a piece, or tap it and then tap where it should go.',
  },
  chess: {
    Goal: 'Trap the other king so it can’t escape. That’s checkmate, and it wins the game.',
    'Taking turns': [
      'White goes first. Then take turns, moving one piece each time.',
      'Land on an enemy piece to take it. You can’t land on your own.',
      'Only the knight can jump over other pieces.',
    ],
    'How the pieces move': [
      'Pawn: one square forward, or two on its first move. It takes one square diagonally forward.',
      'Rook: any distance in a straight line.',
      'Bishop: any distance diagonally.',
      'Queen: any distance, straight or diagonally.',
      'Knight: an L shape, two squares one way and one to the side.',
      'King: one square in any direction.',
    ],
    Check: 'If your king could be taken next turn, you’re in check. You must get out of it right away: move the king, block the attack, or take the attacker. You can never make a move that leaves your own king in check.',
    'Special moves': [
      'Promotion: a pawn that reaches the far side becomes a queen, rook, bishop or knight. You pick.',
      'Castling: the king moves two squares toward a rook, and the rook hops to its other side. Neither piece can have moved, the squares between them must be empty, and the king can’t be in check, pass through it or land in it.',
      'En passant: if an enemy pawn moves two squares and lands beside your pawn, you can take it as if it had moved only one. You have to do it on your very next move.',
    ],
    'A draw': [
      'A player has no legal move but isn’t in check. This is called stalemate.',
      'The same position comes up three times.',
      'Both players make 50 moves in a row with no pawn moved and nothing taken.',
      'There aren’t enough pieces left for a checkmate.',
    ],
    Controls: 'Drag a piece, or tap it and then tap where it should go. To castle, move the king.',
  },
  fourinarow: {
    Goal: 'Be the first to get four of your discs in a row.',
    'How to play': [
      'Red goes first. Then take turns.',
      'Tap a column to drop a disc. It falls to the lowest open space.',
      'Four in a row can go across, up and down, or diagonally.',
      'You can’t play in a full column.',
    ],
    'A draw': 'If the board fills up and nobody has four in a row, it’s a draw.',
  },
  reversi: {
    Goal: 'Have more discs than the other player when the game ends.',
    'How to play': [
      'Black goes first. Then take turns placing one disc.',
      'Your new disc must trap at least one enemy disc in a straight line between it and another of yours. Lines can go across, up and down, or diagonally.',
      'Every disc you trap flips to your color, in all directions at once.',
      'The board marks the squares where you can play.',
      'If you have no move, your turn is skipped.',
    ],
    'The end': 'When neither player can move, the most discs wins. An equal count is a tie.',
    Tip: 'Discs in the corners can never be flipped.',
  },
  mancala: {
    Goal: 'Collect more stones in your store than the other player.',
    'The board': [
      'Player 1 has the bottom six pits and the store on the right.',
      'Player 2 has the top six pits and the store on the left.',
      'Every pit starts with four stones. Player 1 goes first.',
    ],
    'On your turn': [
      'Tap one of your pits to pick up all its stones.',
      'They drop one at a time into the next pits, going counterclockwise. Your store gets one, but the other player’s store is skipped.',
      'If your last stone lands in your store, go again.',
      'If your last stone lands in an empty pit on your side, and the pit across from it has stones, you win that stone and all the ones across.',
    ],
    'The end': 'When one side has no stones left in its pits, the game ends. Each player adds the stones left on their own side to their store. The most stones wins, and an equal count is a tie.',
  },
  dotsandboxes: {
    Goal: 'Close more boxes than the other player.',
    'How to play': [
      'Blue goes first. On your turn, draw one line between two dots that are next to each other.',
      'If your line is the fourth side of a box, the box is yours and you go again.',
      'One line can close two boxes at once.',
      'It doesn’t matter who drew the other sides.',
    ],
    'The end': 'When all 25 boxes are closed, the most boxes wins. There can’t be a tie.',
    Tip: 'Try not to draw the third side of a box. The other player can close it.',
  },
  seabattle: {
    Goal: 'Sink all five enemy ships before they sink yours.',
    'Set up': [
      'Each player places their ships in secret, then passes the screen.',
      'Drag a ship to move it. Tap it once to pick it up, and again to turn it. Shuffle places them all for you.',
      'Ships can touch, but they can’t overlap.',
      'The ships are 5, 4, 3, 3 and 2 squares long.',
    ],
    'On your turn': [
      'Player 1 fires first. Pick a square, then tap Fire. You get one shot each turn.',
      '✕ is a hit and • is a miss.',
      'When every square of a ship is hit, it sinks, and you’re told which one it was.',
      'Pass the screen to the other player. It stays covered until they’re ready.',
    ],
    'Your screen': 'The big grid is the enemy’s water. The small one shows your own ships.',
  },
  harborrow: {
    Goal: 'Buy places, charge rent, and be the last player with money.',
    'On your turn': [
      `Everyone starts with $${START_CASH}. Roll the dice and move that many squares.`,
      'If nobody owns the place you land on, you can buy it or leave it.',
      'If another player owns it, you pay them rent.',
      `Each time you pass or land on Start, you collect $${START_PAY}.`,
      'If you roll a double, you go again. Three doubles in a row sends you to the Dry Dock.',
    ],
    'Rent and houses': [
      'Own every place of one color and the rent there doubles.',
      `With the full color set, you can build up to ${MAX_HOUSES} houses on each place. Houses raise the rent a lot.`,
      'Build evenly: no place can be more than one house ahead of the others in its set.',
      `Ferries charge $${FERRY_RENT.join(', $')}, depending on how many the owner has.`,
      'Tap any square to see its price and rent. Tap your own places to build, sell or mortgage.',
    ],
    'Other squares': [
      'Message in a Bottle: a surprise, good or bad.',
      'Harbor Dues: pay $100.',
      'Storm Damage: go straight to the Dry Dock.',
      'Calm Bay: nothing happens.',
    ],
    'The Dry Dock': [
      'If you just land here, you’re only visiting.',
      `If you’re sent here, your turn ends. To get out, pay $${DOCK_FEE} before you roll, or roll a double. On your third roll you leave whatever you get.`,
      'A double that gets you out moves you, but doesn’t give you another roll.',
      'You still collect rent while you’re stuck.',
    ],
    'Trading and money': [
      'On your turn, you can trade places and cash with anyone who agrees. Sell all the houses in a color set before trading any of it.',
      'Selling a house pays back half its cost.',
      'You can mortgage a place for half its price if its color set has no houses. It earns no rent until you pay that back, plus a tenth.',
      'If you can’t pay what you owe, sell houses, mortgage or trade. If that’s not enough, you’re bankrupt and out.',
      'Whoever you owed gets everything you had. If you owed the bank, your places go back on sale.',
    ],
  },
  fivedice: {
    Goal: 'Fill in all 13 rows of your scorecard for the highest total.',
    'On your turn': [
      'Roll all five dice. You can roll up to three times.',
      'Between rolls, tap the dice you want to keep. The others roll again.',
      'Then pick one empty row to score. You can stop early, but you must fill a row every turn, even if it scores 0.',
      'Each row can only be used once.',
    ],
    'Left side': [
      'Ones to Sixes: add up only the dice with that number.',
      'If this side reaches 63 or more, you get a bonus of 35.',
    ],
    'Right side': [
      '3 of a kind and 4 of a kind: add up all five dice.',
      'Full house, three of one number and two of another: 25.',
      'Run of 4, like 2-3-4-5: 30.',
      'Run of 5, like 2-3-4-5-6: 40.',
      '5 of a kind: 50.',
      'Chance: add up all five dice, whatever they are.',
    ],
    'The end': 'When every row is full, the highest total wins. Equal totals tie. Playing alone? Try to beat your best score.',
  },
  liarsdice: {
    Goal: 'Be the last player with any dice.',
    'How to play': [
      'Everyone starts with five dice and looks at them in secret.',
      'The first player bids how many dice show one number, counting everyone’s dice. “Four 3s” means at least four dice show a 3.',
      'The next player either bids higher or calls “Liar!”',
      'A higher bid has more dice of any number, or the same number of dice with a higher face.',
      'You don’t have to tell the truth. Bluffing is the game!',
    ],
    'Calling liar': [
      'Everyone’s dice are shown and counted.',
      'If the bid was true, or there were even more, the caller loses a die.',
      'If there were fewer, the bidder loses a die.',
      'Everyone rolls again, and the player who lost a die bids first. If they’re out of dice, the next player starts.',
    ],
    'Good to know': 'Ones are not wild here. They only count as ones.',
  },
  crazyeights: {
    Goal: 'Be the first to play all your cards.',
    'Starting out': 'With two players, you get seven cards each. With three or four, you get five.',
    'On your turn': [
      'Play one card that matches the suit or the number of the top card.',
      'An 8 can be played any time. You then pick the suit the next player must follow.',
      'If you can’t play, or don’t want to, draw one card. You can play a card after that, or end your turn.',
      'Then pass the screen. It stays covered until the next player is ready.',
    ],
    'Running out': [
      'When the deck is empty, the played cards are shuffled to make a new one. The top card stays.',
      'If nobody can play or draw, the player with the fewest cards wins. Equal counts tie.',
    ],
  },
  rummy: {
    Goal: 'Be the first to 500 points. You score the cards you put on the table, and lose the ones you’re left holding. This is the version called Rummy 500.',
    'Starting out': 'With two players, you get thirteen cards each. With three or four, you get seven.',
    'On your turn': [
      'You always have to draw first. Take a card from the deck, or take from the discards, which are spread out so you can see them all.',
      'You can reach any discard you can play right away. You take every card on top of it too, and must play the one you reached for first. The rest can stay in your hand.',
      'You can always take just the top discard. You don’t have to play it, but you can’t discard it that turn.',
      'Put down any sets or runs you have. A set is three or four of the same number. A run is three or more in a row in one suit. Aces are low or high.',
      'Add cards to any set or run on the table. They stay in front of you and score for you.',
      'Discard one card to end your turn.',
    ],
    'Ending a hand': [
      'The hand ends when someone has no cards left. You don’t need a card to discard.',
      'When the deck is empty, you have to take from the discards instead.',
      'If everyone then has three turns in a row and nobody plays a card, the hand ends there.',
    ],
    Scoring: [
      'Everyone adds up the cards they played, then takes away the cards they still hold. A score can go below zero.',
      'Kings, queens, jacks and tens are 10 each, and lower cards count as their number.',
      'Aces are 15, or 1 when played in a run with a two.',
      'If the lead is shared at 500 or more, play another hand.',
    ],
    Controls: [
      'Tap the top discard to take it. Tap one further down to lift it, then tap again to take them all.',
      'Cards you just drew glow blue-green.',
      'Tap cards to pick them, then tap “Put down” or “Discard”.',
      'To add to the table, pick your cards and tap the set or run that lights up.',
      '“Sort” switches your cards between suit order and number order.',
    ],
  },
  forehead: {
    Goal: 'Guess as many words as you can in 60 seconds, using clues from your friends.',
    'How to play': [
      'Pick a pack, then hold the phone sideways on your forehead so everyone else can see the word.',
      'After a 3-second countdown, your friends describe or act out the word. They can’t say it.',
      'Got it? Tip the screen down toward the floor.',
      'Want to pass? Tip it up toward the ceiling.',
      'Face it forward again for the next word.',
      'Tapping works too, with one side for “Got it” and the other for “Pass”.',
    ],
    Scoring: 'You get one point for each word you guess. When time runs out, you see the full list. Then pass the phone to the next player.',
    'Good to know': 'Two can play, and it gets better with more. The phone doesn’t keep score between players, so remember your number.',
  },
  oddoneout: {
    Goal: 'Everyone has the same secret word except one player. Find the odd one out, or, if it’s you, don’t get found.',
    'How to play': [
      'Pass the phone around. Each player taps their name, looks in secret, hides it and hands it on.',
      'Everyone sees what kind of word it is, such as an animal. Only the odd one out doesn’t see the word.',
      'Put the phone down. Take turns saying one word about the secret word. With five players or fewer, go around twice.',
      'To keep track, one player can write each word on the pad. It shows who said what, and you’ll see it again when you vote.',
      'A clue that’s too easy tells the odd one out the word. A clue that’s too strange makes you look guilty.',
    ],
    'The vote': [
      'Talk it over, count to three, and all point at who you think it is.',
      'If it’s a tie, talk some more and point again. If you can’t agree, the odd one out gets away.',
      'If you catch the odd one out, they get one guess at the word. If they’re right, they win after all.',
    ],
    Scoring: 'If the odd one out wins, they get 2 points. If not, everyone else gets 1. The scores carry on when you play again, so stop whenever you like.',
  },
};

// The button under a game's name that opens its rules.
export function howTo({ id, name }) {
  return el('button', {
    class: 'help',
    onclick: () => {
      const body = Object.entries(RULES[id]).flatMap(([heading, text]) => [
        el('h3', {}, heading), Array.isArray(text) ? el('ul', {}, text.map(line => el('li', {}, line))) : el('p', {}, text)]);
      const dialog = openDialog(`How to play ${name}`,
        el('div', { class: 'rules', tabindex: 0, role: 'group', 'aria-label': 'Rules' }, body), // focusable, so arrow keys scroll it
        el('div', { class: 'row end' }, el('button', { class: 'btn primary', onclick: () => dialog.close() }, 'Close')));
      dialog.classList.add('howto');
    },
  }, 'How to play');
}
