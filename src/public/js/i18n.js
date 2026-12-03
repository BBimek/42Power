// UI strings in English and Czech. Game content carries its own { en, cs } fields.
const STRINGS = {
  en: {
    appName: 'Leader on Duty',
    tagline: 'Gamified onboarding for new leaders',
    login: 'Sign in', username: 'Username', password: 'Password', loginFailed: 'Wrong username or password.',
    loginHint: 'Demo accounts are listed in the README.', logout: 'Sign out',
    journey: 'Your journey', play: 'Play', replay: 'Replay', locked: 'Locked', admin: 'Admin',
    contacts: "Who's who", handbook: 'Handbook', badges: 'Badges', back: 'Back',
    contactsLocked: 'Not met yet. Attend an event with this person yourself.',
    policyLocked: 'Not learned yet. Make the decision in a mission to unlock it.',
    duckTitle: 'Quack, your onboarding duck',
    duckTips: [
      'Leaders who delegate well finish more missions. Do not send yourself everywhere.',
      'Incidents 🚨 expire fast. Handle them before meetings that can wait.',
      'Tired people fail more often. Watch the energy bars.',
      'Meeting people in person unlocks them in Who’s who.',
    ],
    start: 'Start shift', clock: 'Time', trust: 'Team trust', reputation: 'Reputation', budget: 'Budget', xp: 'XP',
    pause: 'Pause', team: 'Your team', feed: 'Live feed', noEvents: 'Quiet for now. Watch the map for new markers.',
    idle: 'At base', travel: 'On the way', onsite: 'On site', return: 'Returning', absent: 'Absent',
    energy: 'Energy', needs: 'Needs', duration: 'Duration', expiresIn: 'Respond within', min: 'min',
    people: 'people', chance: 'Success chance', send: 'Send team', selectStaff: 'Choose who goes:',
    leaderRequired: '⭐ You must go yourself', leaderPreferred: '⭐ Better if you go yourself',
    needLeader: 'Add yourself to the team for this one.', pickSomeone: 'Pick at least one person.',
    statusOpen: 'Waiting for a response', statusEnroute: 'Team on the way', statusOnsite: 'Team working',
    statusDecision: 'Decision needed', statusDone: 'Completed', statusFailed: 'Failed', statusExpired: 'Missed',
    decision: 'Your call', policyLearned: 'Handbook rule unlocked', continue: 'Continue',
    correct: 'Good call!', wrong: 'Not quite.',
    contactMet: 'New contact', contactMissed: 'Delegated. You did not meet {name} personally.',
    success: 'Success', failed: 'Failed', expired: 'Missed: nobody responded in time',
    endDay: 'End shift', reportTitle: 'Shift report', stars: 'Stars', handled: 'Handled', missed: 'Missed or failed',
    decisionsRight: 'Good decisions', newContacts: 'People you met', newPolicies: 'Rules learned', badgeEarned: 'Badge earned',
    nextLevel: 'Next level', toJourney: 'Back to journey', tryAgain: 'Try again',
    duckApproved: 'the rubber duck has approved this message',
    tutorial: 'How to play', minutes: 'minutes',
    howTo: [
      'Markers appear on the plant map. Click one to open it.',
      'Pick team members whose skills match the needs, then press Send.',
      'When they arrive you may need to make a decision based on company rules.',
      'Finish missions before they expire. Keep trust and reputation high.',
    ],
    lang: 'Česky',
  },
  cs: {
    appName: 'Leader on Duty',
    tagline: 'Herní onboarding pro nové vedoucí',
    login: 'Přihlásit', username: 'Uživatel', password: 'Heslo', loginFailed: 'Špatné jméno nebo heslo.',
    loginHint: 'Demo účty najdete v README.', logout: 'Odhlásit',
    journey: 'Vaše cesta', play: 'Hrát', replay: 'Hrát znovu', locked: 'Zamčeno', admin: 'Správa',
    contacts: 'Kdo je kdo', handbook: 'Příručka', badges: 'Odznaky', back: 'Zpět',
    contactsLocked: 'Zatím nepoznáno. Zúčastněte se akce s touto osobou osobně.',
    policyLocked: 'Zatím neodemčeno. Rozhodněte se v misi a pravidlo se odemkne.',
    duckTitle: 'Kvak, vaše onboardingová kachna',
    duckTips: [
      'Kdo umí delegovat, splní víc misí. Neposílejte všude sami sebe.',
      'Incidenty 🚨 rychle vyprší. Řešte je dřív než porady, které počkají.',
      'Unavení lidé častěji selžou. Hlídejte ukazatele energie.',
      'Osobní setkání odemkne člověka v sekci Kdo je kdo.',
    ],
    start: 'Začít směnu', clock: 'Čas', trust: 'Důvěra týmu', reputation: 'Reputace', budget: 'Rozpočet', xp: 'XP',
    pause: 'Pauza', team: 'Váš tým', feed: 'Živý přehled', noEvents: 'Zatím klid. Sledujte nové značky na mapě.',
    idle: 'Na základně', travel: 'Na cestě', onsite: 'Na místě', return: 'Vrací se', absent: 'Nepřítomen',
    energy: 'Energie', needs: 'Potřeba', duration: 'Doba', expiresIn: 'Reagujte do', min: 'min',
    people: 'lidí', chance: 'Šance na úspěch', send: 'Vyslat tým', selectStaff: 'Vyberte, kdo půjde:',
    leaderRequired: '⭐ Musíte jít osobně', leaderPreferred: '⭐ Lepší, když půjdete osobně',
    needLeader: 'Tady musíte být v týmu i vy.', pickSomeone: 'Vyberte alespoň jednoho člověka.',
    statusOpen: 'Čeká na reakci', statusEnroute: 'Tým je na cestě', statusOnsite: 'Tým pracuje',
    statusDecision: 'Je třeba rozhodnout', statusDone: 'Splněno', statusFailed: 'Nepovedlo se', statusExpired: 'Zmeškáno',
    decision: 'Vaše rozhodnutí', policyLearned: 'Odemčeno pravidlo z příručky', continue: 'Pokračovat',
    correct: 'Dobré rozhodnutí!', wrong: 'Tohle ne úplně.',
    contactMet: 'Nový kontakt', contactMissed: 'Delegováno. S osobou {name} jste se osobně nepotkali.',
    success: 'Úspěch', failed: 'Neúspěch', expired: 'Zmeškáno: nikdo nereagoval včas',
    endDay: 'Ukončit směnu', reportTitle: 'Zpráva ze směny', stars: 'Hvězdy', handled: 'Vyřešeno', missed: 'Zmeškáno nebo neúspěšné',
    decisionsRight: 'Dobrá rozhodnutí', newContacts: 'Lidé, které jste poznali', newPolicies: 'Naučená pravidla', badgeEarned: 'Získaný odznak',
    nextLevel: 'Další úroveň', toJourney: 'Zpět na cestu', tryAgain: 'Zkusit znovu',
    duckApproved: 'the rubber duck has approved this message',
    tutorial: 'Jak hrát', minutes: 'minut',
    howTo: [
      'Na mapě závodu se objevují značky. Klikněte na ni a otevřete ji.',
      'Vyberte členy týmu s dovednostmi podle potřeby a stiskněte Vyslat.',
      'Po příjezdu možná budete rozhodovat podle firemních pravidel.',
      'Plňte mise dřív, než vyprší. Udržujte vysokou důvěru a reputaci.',
    ],
    lang: 'English',
  },
};

let lang = localStorage.getItem('lod.lang') || 'en';

export const getLang = () => lang;
export function setLang(l) { lang = l; localStorage.setItem('lod.lang', l); document.documentElement.lang = l; }
export function toggleLang() { setLang(lang === 'en' ? 'cs' : 'en'); }

// UI string lookup with {placeholder} replacement.
export function t(key, vars = {}) {
  const s = STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
  return typeof s === 'string' ? s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '') : s;
}

// Content lookup: picks the current language from a { en, cs } object or returns a plain string.
export function tc(value) {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  return value[lang] ?? value.en ?? '';
}

// Escape text before inserting it into HTML.
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
