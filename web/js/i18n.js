// English and Hindi words for the game.

const WORDS = {
  en: {
    name: 'Goti',
    tagline: 'Carrom for the whole family',
    sample: 'Prototype · physics engine coming',
    friend: 'Play a friend',
    friendHelp: 'Two players, one board',
    computer: 'Play the computer',
    computerHelp: 'Needs the physics engine',
    challenges: 'Challenges',
    challengesHelp: 'Trick shots to master',
    howto: 'How to play',
    howtoHelp: 'The rules in pictures',
    soon: 'coming soon',
    back: 'Back',
    restart: 'Start again',
    aimGuide: 'Aim guide',
    player: (n) => `Player ${n}`,
    white: 'White',
    black: 'Black',
    queen: 'Queen',
    onBoard: 'on the board',
    pocketed: 'pocketed',
    turn: 'Your turn',
    level: 'Level',
    goal_queen: 'Pocket the queen',
    goal_any: 'Pocket any coin',
    goal_all: 'Pocket every coin',
    shotsLeft: (n) => (n === 1 ? '1 shot left' : `${n} shots left`),
    shots: (n) => (n === 1 ? '1 shot' : `${n} shots`),
    help: 'Drag the striker along your line. Then pull back anywhere on the board and let go to shoot.',
    preview: 'Preview: the striker stops at its first touch. Real knocks, rebounds and pockets arrive with the physics engine.',
    stop_piece: 'Touched a coin',
    stop_cushion: 'Touched the cushion',
    stop_pocket: 'Striker in the pocket',
    stop_stop: 'Stopped',
    outOfShots: 'Out of shots',
    outOfShotsHelp: 'Challenges are scored once the physics engine is built.',
    tryAgain: 'Try again',
    blocked: 'Move the striker off the coin first',
    settings: 'Settings',
    sound: 'Sound',
    language: 'Language',
    close: 'Close',
    rules: [
      ['Place', 'Put the striker on your base line, between the two red circles.'],
      ['Aim and flick', 'Pull back and let go. The striker hits the coins; you never touch the coins yourself.'],
      ['Pocket your colour', 'Each pocketed coin of your colour scores. Pocket one and you play again.'],
      ['The queen', 'The red queen is worth the most, but you must cover it: pocket one of your own coins right after it.'],
      ['Fouls', 'If the striker falls into a pocket, you lose your turn and give back a coin.'],
    ],
    noServer: 'The game could not be loaded. Start it with: cargo run --release --bin goti -- serve',
  },
  hi: {
    name: 'गोटी',
    tagline: 'पूरे परिवार के लिए कैरम',
    sample: 'नमूना · भौतिकी इंजन आने वाला है',
    friend: 'दोस्त के साथ खेलो',
    friendHelp: 'दो खिलाड़ी, एक बोर्ड',
    computer: 'कंप्यूटर के साथ खेलो',
    computerHelp: 'भौतिकी इंजन चाहिए',
    challenges: 'चुनौतियाँ',
    challengesHelp: 'कमाल के शॉट सीखो',
    howto: 'कैसे खेलें',
    howtoHelp: 'चित्रों में नियम',
    soon: 'जल्द आएगा',
    back: 'वापस',
    restart: 'फिर से',
    aimGuide: 'निशाना गाइड',
    player: (n) => `खिलाड़ी ${n}`,
    white: 'सफ़ेद',
    black: 'काली',
    queen: 'रानी',
    onBoard: 'बोर्ड पर',
    pocketed: 'पॉकेट में',
    turn: 'तुम्हारी बारी',
    level: 'स्तर',
    goal_queen: 'रानी को पॉकेट करो',
    goal_any: 'कोई भी गोटी पॉकेट करो',
    goal_all: 'हर गोटी पॉकेट करो',
    shotsLeft: (n) => `${n} शॉट बचे`,
    shots: (n) => `${n} शॉट`,
    help: 'स्ट्राइकर को अपनी लाइन पर खिसकाओ। फिर बोर्ड पर कहीं भी पीछे खींचो और छोड़ दो।',
    preview: 'नमूना: स्ट्राइकर पहली टक्कर पर रुक जाता है। असली टक्कर, उछाल और पॉकेट भौतिकी इंजन के साथ आएँगे।',
    stop_piece: 'गोटी से टकराया',
    stop_cushion: 'किनारे से टकराया',
    stop_pocket: 'स्ट्राइकर पॉकेट में',
    stop_stop: 'रुक गया',
    outOfShots: 'शॉट ख़त्म',
    outOfShotsHelp: 'भौतिकी इंजन बनने के बाद चुनौतियों के अंक मिलेंगे।',
    tryAgain: 'फिर कोशिश करो',
    blocked: 'पहले स्ट्राइकर को गोटी से हटाओ',
    settings: 'सेटिंग्स',
    sound: 'आवाज़',
    language: 'भाषा',
    close: 'बंद करो',
    rules: [
      ['रखो', 'स्ट्राइकर को अपनी बेस लाइन पर, दोनों लाल गोलों के बीच रखो।'],
      ['निशाना और झटका', 'पीछे खींचो और छोड़ दो। स्ट्राइकर गोटियों को मारता है; गोटियों को हाथ नहीं लगाते।'],
      ['अपने रंग की गोटी', 'अपने रंग की हर पॉकेट हुई गोटी के अंक मिलते हैं। एक पॉकेट करो तो फिर से बारी।'],
      ['रानी', 'लाल रानी सबसे क़ीमती है, पर उसे ढकना होता है: उसके ठीक बाद अपनी एक गोटी पॉकेट करो।'],
      ['फ़ाउल', 'स्ट्राइकर पॉकेट में गिरे तो बारी जाती है और एक गोटी वापस रखनी पड़ती है।'],
    ],
    noServer: 'गेम लोड नहीं हो सका। ऐसे शुरू करें: cargo run --release --bin goti -- serve',
  },
};

let lang = localStorage.getItem('goti.lang') === 'hi' ? 'hi' : 'en';

export function getLang() { return lang; }

export function setLang(l) {
  lang = l === 'hi' ? 'hi' : 'en';
  localStorage.setItem('goti.lang', lang);
  document.documentElement.lang = lang;
}

export function t(key, ...args) {
  const v = WORDS[lang][key] ?? WORDS.en[key] ?? key;
  return typeof v === 'function' ? v(...args) : v;
}

export function title(x) {
  return lang === 'hi' ? x.title_hi : x.title;
}

document.documentElement.lang = lang;
