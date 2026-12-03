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
      'Good decisions can open 🎁 bonus activities. Bad ones may come back as ↪ follow-ups.',
      'In a hurry? The knowledge test lets you skip the levels.',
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
    bonus: 'Bonus', followup: 'Follow-up', bonusUnlocked: 'Bonus activity unlocked', followupComing: 'Consequence coming',
    bonusNote: 'A good decision earlier opened this extra activity.', followupNote: 'This happened because of an earlier choice or outcome.',
    bonusFound: 'Bonus activities found', bonusHint: 'Different decisions open more.',
    testTitle: 'Knowledge test', testDesc: 'Check what you know about the onboarding materials. Pass mark: {pass}%.',
    testFull: 'Full test', testShort: 'Short test', questions: 'questions', bestResult: 'Best result', notTaken: 'Not taken yet.',
    certifiedBadge: 'Certified leader',
    shortLocked: 'Short test unlocks at {stars}★ or {xp} XP. You have {haveStars}★ and {haveXp} XP.',
    shortExplain: 'Topics you practised in the levels get 1 question, new topics get 2.',
    testStrip: 'Already know the material? Skip the levels and take the knowledge test.', goToTest: 'Go to the test',
    questionOf: 'Question {i} of {n}', previous: 'Back', next: 'Next', finishTest: 'Finish test',
    testPassed: 'Passed!', testFailed: 'Not yet. Let us close the gaps.',
    scoreLine: '{right} of {total} correct. Pass mark {pass}%.',
    failAdvice: 'Study the topics below or play the recommended levels, then try again.',
    levelsUnlocked: 'The recommended levels are now unlocked for you.',
    worthReread: 'Worth a second look', recommended: 'Recommended for you', byTopic: 'Result by topic',
    reviewAnswers: 'Review your mistakes', yourAnswer: 'Your answer', correctAnswer: 'Correct answer', retake: 'Retake test',
    study: 'Study', studyNotes: 'Study notes', source: 'Source', practiseIn: 'Practise in',
    rulesLearned: 'rules learned', practiceRules: 'Practice only, not in the test', plantRules: 'Plant rules (fictional)',
    quitTest: 'Leave the test? Your answers will be lost.',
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
      'Dobrá rozhodnutí mohou otevřít 🎁 bonusové aktivity. Špatná se mohou vrátit jako ↪ následky.',
      'Spěcháte? Test znalostí vám umožní úrovně přeskočit.',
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
    bonus: 'Bonus', followup: 'Následek', bonusUnlocked: 'Odemčena bonusová aktivita', followupComing: 'Blíží se následek',
    bonusNote: 'Tuto aktivitu navíc otevřelo dřívější dobré rozhodnutí.', followupNote: 'Stalo se to kvůli dřívější volbě nebo výsledku.',
    bonusFound: 'Nalezené bonusové aktivity', bonusHint: 'Jiná rozhodnutí otevřou další.',
    testTitle: 'Test znalostí', testDesc: 'Ověřte si, co víte z onboardingových materiálů. Hranice úspěšnosti: {pass} %.',
    testFull: 'Celý test', testShort: 'Zkrácený test', questions: 'otázek', bestResult: 'Nejlepší výsledek', notTaken: 'Zatím neabsolvováno.',
    certifiedBadge: 'Certifikovaný vedoucí',
    shortLocked: 'Zkrácený test se odemkne při {stars}★ nebo {xp} XP. Máte {haveStars}★ a {haveXp} XP.',
    shortExplain: 'Témata procvičená v úrovních mají 1 otázku, nová témata 2.',
    testStrip: 'Látku už znáte? Přeskočte úrovně a udělejte si test znalostí.', goToTest: 'Na test',
    questionOf: 'Otázka {i} z {n}', previous: 'Zpět', next: 'Další', finishTest: 'Dokončit test',
    testPassed: 'Úspěch!', testFailed: 'Zatím ne. Doplňme mezery.',
    scoreLine: '{right} z {total} správně. Hranice úspěšnosti {pass} %.',
    failAdvice: 'Nastudujte témata níže nebo si zahrajte doporučené úrovně a zkuste to znovu.',
    levelsUnlocked: 'Doporučené úrovně jsou teď pro vás odemčené.',
    worthReread: 'Stojí za zopakování', recommended: 'Doporučujeme', byTopic: 'Výsledek podle témat',
    reviewAnswers: 'Projděte si chyby', yourAnswer: 'Vaše odpověď', correctAnswer: 'Správná odpověď', retake: 'Opakovat test',
    study: 'Studovat', studyNotes: 'Studijní poznámky', source: 'Zdroj', practiseIn: 'Procvičíte v',
    rulesLearned: 'naučených pravidel', practiceRules: 'Jen na procvičení, není v testu', plantRules: 'Pravidla závodu (fiktivní)',
    quitTest: 'Opustit test? Vaše odpovědi se ztratí.',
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
