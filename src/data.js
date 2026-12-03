// CarAutomotive — game content: people, contacts and missions.
// Loaded BEFORE script.js. Pure data + small evaluate() functions.
//
// Helpers
//   L(en, cs)          — a bilingual text
//   say(who, en, cs)   — one dialogue line; who = "me" or a PEOPLE id
//
// Step fields
//   label, title, text — texts (text may be a function of state)
//   dialogue           — lines shown once before the choices
//   options            — buttons; the LAST one is chosen when time runs out
//   ask                — what the player says when calling someone who can't help
//   calls              — { contactId: callDef or (state) => callDef }
//
// Option / callDef fields
//   log, minutes, rep, set, contact (id or [ids]), helped, condition(s)
//   dialogue           — conversation shown after the choice / during the call
//   next               — next step id (or function); empty = mission ends
//   back: true         — return to the same step (for calls that only give info)

const L = (en, cs) => ({ en, cs });
const say = (who, en, cs) => ({ who, text: { en, cs } });

const STEP_TIME = (s) => (s.flags.tired ? 20 : 30);

/* ------------------------------------------------------------------ */
/* People. Anyone in state.contacts appears in the player's phone.     */
/* ------------------------------------------------------------------ */

const PEOPLE = {
    eva: {
        name: L("Eva", "Eva"),
        role: L("your sister", "vaše sestra"),
        noHelp: (s) => s.flags.evaUpset
            ? L("Oh, now you need me? Sorry, I'm busy.", "Aha, teď mě potřebuješ? Promiň, nemám čas.")
            : L("Sweetie, I sell insurance. I have no idea how to help with that. Call me about family stuff!",
                "Zlato, já prodávám pojištění. S tímhle ti neporadím. Volej mi kvůli rodinným věcem!")
    },
    hana: {
        name: L("Mrs. Hana", "paní Hana"),
        role: L("neighbour, 3rd floor", "sousedka, 3. patro"),
        met: L("Mrs. Hana thanked you and wrote her phone number on your hand.", "Paní Hana vám poděkovala a napsala vám své číslo na ruku."),
        noHelp: L("Oh dear, I'm a retired teacher. I can't help with that, but I'll keep my fingers crossed for you!",
                  "Ach jo, já jsem učitelka v důchodu. S tím vám nepomůžu, ale budu vám držet palce!")
    },
    vasil: {
        name: L("Vasil", "Vasil"),
        role: L("Bolt driver", "řidič Boltu"),
        met: L("You chatted with Vasil, the Bolt driver, and saved his number. \"I know half the city,\" he said.",
               "Popovídali jste si s řidičem Boltu Vasilem a uložili si jeho číslo. „Znám půlku města,“ řekl."),
        noHelp: L("My friend, I drive cars. That I cannot fix. But if you ever need a ride, call me!",
                  "Kamaráde, já řídím auta. Tohle neopravím. Ale kdybys potřeboval odvézt, zavolej!")
    },
    marek: {
        name: L("Marek", "Marek"),
        role: L("electrician", "elektrikář"),
        met: L("On the bus you sat next to Marek, an electrician. He gave you his business card.",
               "V autobuse jste seděli vedle Marka, elektrikáře. Dal vám svou vizitku."),
        noHelp: L("Sorry, if it has no wires, I'm not your guy.", "Promiň, co nemá dráty, tomu nerozumím.")
    },
    ondrej: {
        name: L("Ondřej", "Ondřej"),
        role: L("shift leader", "mistr směny"),
        noHelp: L("I'd like to help, boss, but that's outside my area. Try someone else.",
                  "Rád bych pomohl, šéfe, ale tohle není moje parketa. Zkuste někoho jiného.")
    },
    lucie: {
        name: L("Lucie", "Lucie"),
        role: L("HR", "personální oddělení"),
        noHelp: L("I can tell you what the rules say, but I can't solve this one for you.",
                  "Můžu vám říct, co říkají pravidla, ale tohle za vás nevyřeším.")
    },
    karel: {
        name: L("Karel", "Karel"),
        role: L("head of maintenance", "vedoucí údržby"),
        noHelp: L("That's not a machine problem. Call me when something breaks.",
                  "To není problém stroje. Zavolejte, až se něco rozbije.")
    },
    jitka: {
        name: L("Jitka", "Jitka"),
        role: L("quality engineer", "kvalitářka"),
        noHelp: L("I'm afraid that's not a quality issue.", "To bohužel není otázka kvality.")
    },
    agency: {
        name: L("Iveta", "Iveta"),
        role: L("Flexi staffing agency", "personální agentura Flexi"),
        noHelp: L("We provide people, not miracles. I can't help with this one.",
                  "Dodáváme lidi, ne zázraky. S tímhle vám nepomůžu.")
    },
    klara: {
        name: L("Klára", "Klára"),
        role: L("director's assistant", "asistentka ředitelky"),
        noHelp: L("I can only help with the director's calendar, sorry.",
                  "Pomůžu jen s kalendářem paní ředitelky, promiňte.")
    },
    svoboda: {
        name: L("Ing. Svoboda", "Ing. Svoboda"),
        role: L("spare parts supplier", "dodavatel náhradních dílů"),
        noHelp: L("We sell spare parts. For this you need someone else.",
                  "My prodáváme náhradní díly. Na tohle potřebujete někoho jiného.")
    },
    petr: {
        name: L("Petr", "Petr"),
        role: L("assembly operator", "montážní operátor"),
        met: L("Vasil sent you Petr's number.", "Vasil vám poslal Petrovo číslo."),
        noHelp: L("I'd love to help, but I don't know anything about that.",
                  "Rád bych pomohl, ale o tom nic nevím.")
    },
    tomas: {
        name: L("Tomáš", "Tomáš"),
        role: L("plumber", "instalatér"),
        met: L("Marek sent you the number of Tomáš, a plumber.", "Marek vám poslal číslo na Tomáše, instalatéra."),
        noHelp: L("I'm a plumber. If it's not water, it's not me.", "Já jsem instalatér. Když to není voda, nejsem to já.")
    },

    // People you talk to but cannot call
    novotny: { name: L("Mr. Novotný", "pan Novotný"), role: L("neighbour below you", "soused pod vámi") },
    jana: { name: L("Jana", "Jana"), role: L("operator", "operátorka") },
    radek: { name: L("Radek", "Radek"), role: L("operator", "operátor") },
    becker: { name: L("Mr. Becker", "pan Becker"), role: L("buyer, AutoWerk", "nákupčí, AutoWerk") },
    novakova: { name: L("Ing. Nováková", "Ing. Nováková"), role: L("plant director", "ředitelka závodu") }
};

const START_CONTACTS = ["eva"];
const WORK_CONTACTS = ["ondrej", "lucie", "karel", "jitka", "agency", "klara", "svoboda"];

/* ------------------------------------------------------------------ */
/* Shared calculations                                                 */
/* ------------------------------------------------------------------ */

// Mission 8: how many extra panels can we make by Friday?
function capacity(s) {
    let c = 80;
    if (s.flags.helpOndrej) c += s.flags.swap === "ignore" ? 30 : 60;
    if (s.flags.helpPetr) c += 40;
    if (s.flags.helpAgency) c += 30;
    if (s.flags.helpKarel) c += 40;
    if (s.flags.forced) c += 70;
    if (s.flags.backlog) c -= 40;
    return c;
}
const capacityNeed = (s) => (s.flags.promise === "all" ? 200 : 120);

// Mission 9: how many of the 5 stuck operators have transport?
function snowRides(s) {
    let n = 0;
    if (s.flags.snowVasil) n += 4;
    if (s.flags.snowEva) n += 2;
    if (s.flags.snowMarek) n += 2;
    return Math.min(5, n);
}

/* ------------------------------------------------------------------ */
/* Missions                                                            */
/* ------------------------------------------------------------------ */

const MISSIONS = [

/* ======================= MONDAY ======================= */

/* 1 — Don't be late (everything on one screen, 60 s) */
{
    type: "multi",
    day: 1,
    startTime: 6 * 60 + 40,
    deadline: 7 * 60 + 15,
    timeLimit: 60,
    eyebrow: L("Your first day at work", "Váš první pracovní den"),
    title: L("Don't be late!", "Nepřijďte pozdě!"),
    intro: L(
        "Your shift starts at 7:15 AM. You woke up at 6:40 AM. There is not enough time for everything. Plan your morning on this screen. You have 1 minute.",
        "Směna začíná v 7:15. Probudili jste se v 6:40. Na všechno čas nebude. Naplánujte si ráno na této obrazovce. Máte 1 minutu."
    ),
    submitLabel: L("Leave home →", "Vyrazit z domu →"),
    groups: [
        {
            id: "breakfast",
            label: L("Breakfast", "Snídaně"),
            options: [
                { text: L("Have breakfast (10 min)", "Nasnídat se (10 min)"), log: L("Had breakfast (+10 min).", "Nasnídali jste se (+10 min)."), minutes: 10, set: { breakfast: true } },
                { text: L("Skip breakfast", "Vynechat snídani"), log: L("Skipped breakfast.", "Vynechali jste snídani."), minutes: 0 }
            ]
        },
        {
            id: "shower",
            label: L("Shower", "Sprcha"),
            options: [
                { text: L("Take a shower (10 min)", "Osprchovat se (10 min)"), log: L("Took a shower (+10 min).", "Osprchovali jste se (+10 min)."), minutes: 10 },
                { text: L("Skip the shower", "Vynechat sprchu"), log: L("Skipped the shower. Colleagues noticed.", "Vynechali jste sprchu. Kolegové si toho všimli."), minutes: 0, rep: -5 }
            ]
        },
        {
            id: "coffee",
            label: L("Coffee", "Káva"),
            options: [
                { text: L("Make coffee (5 min)", "Uvařit kávu (5 min)"), log: L("Made coffee (+5 min).", "Uvařili jste si kávu (+5 min)."), minutes: 5, set: { coffee: true } },
                { text: L("No coffee today", "Dnes bez kávy"), log: L("Skipped coffee.", "Vynechali jste kávu."), minutes: 0 }
            ]
        },
        {
            id: "neighbour",
            label: L("On the stairs", "Na schodech"),
            options: [
                {
                    text: L("Help old Mrs. Hana carry her shopping (5 min)", "Pomoct staré paní Haně s nákupem (5 min)"),
                    log: L("Carried Mrs. Hana's shopping to the 3rd floor (+5 min).", "Vynesli jste paní Haně nákup do 3. patra (+5 min)."),
                    minutes: 5,
                    contact: "hana"
                },
                {
                    text: L("Say sorry, you're in a hurry", "Omluvit se, spěcháte"),
                    log: L("Hurried past Mrs. Hana on the stairs.", "Proběhli jste kolem paní Hany na schodech."),
                    minutes: 0
                }
            ]
        },
        {
            id: "transport",
            label: L("Transport", "Doprava"),
            options: [
                { text: L("Take a Bolt (10 min)", "Jet Boltem (10 min)"), log: L("Took a Bolt to work (+10 min).", "Jeli jste do práce Boltem (+10 min)."), minutes: 10, contact: "vasil" },
                { text: L("Take the bus (30 min)", "Jet autobusem (30 min)"), log: L("Took the bus to work (+30 min).", "Jeli jste do práce autobusem (+30 min)."), minutes: 30, contact: "marek" }
            ]
        }
    ],
    evaluate(s) {
        if (!s.flags.breakfast && !s.flags.coffee) s.flags.tired = true;
        const tired = s.flags.tired
            ? " " + tr(L("You skipped both breakfast and coffee, so you will be tired for the rest of the day.",
                         "Vynechali jste snídani i kávu, takže budete po zbytek dne unavení."))
            : "";
        if (s.time <= this.deadline) {
            return {
                success: true, rep: 10,
                status: L("On time", "Včas"),
                message: tr(L("You arrived before your shift started. A good first impression (+10).",
                              "Dorazili jste před začátkem směny. Dobrý první dojem (+10).")) + tired
            };
        }
        s.warnings += 1;
        return {
            success: false, rep: -15,
            status: L("Late, official warning", "Pozdní příchod, napomenutí"),
            message: tr(L("You arrived late on your first day. Your supervisor issued an official warning (−15).",
                          "První den jste přišli pozdě. Nadřízený vám udělil oficiální napomenutí (−15).")) + tired
        };
    }
},

/* 2 — The missing operator */
{
    type: "steps",
    day: 1,
    startTime: 7 * 60 + 15,
    deadline: 7 * 60 + 30,
    timeLimit: STEP_TIME,
    eyebrow: L("The morning shift", "Ranní směna"),
    title: L("The missing operator", "Chybějící operátor"),
    intro: L("You enter the workshop. Production starts at 7:30 AM.", "Vcházíte do dílny. Výroba začíná v 7:30."),
    onStart(s) {
        addContacts(WORK_CONTACTS, false);
        addLog(tr(L("Ondřej gave you the internal phone list (7 new contacts).", "Ondřej vám dal interní telefonní seznam (7 nových kontaktů).")));
    },
    start: "staff",
    steps: {
        staff: {
            dialogue: [
                say("ondrej", "Good morning! You must be the new manager. I'm Ondřej, I run the morning shift.", "Dobré ráno! Vy budete nový vedoucí. Já jsem Ondřej, mistr ranní směny."),
                say("me", "Good morning, nice to meet you. Is everything ready for the 7:30 start?", "Dobré ráno, těší mě. Je všechno připravené na start v 7:30?"),
                say("ondrej", "Almost. Radka from station 3 hasn't come in and she isn't answering her phone.", "Skoro. Radka ze stanice 3 nepřišla a nebere telefon."),
                say("me", "Do we have anyone in reserve?", "Máme někoho v záloze?"),
                say("ondrej", "Not today. Two people are on holiday. Without station 3 the line runs slower and the others get overloaded.", "Dnes ne. Dva lidi mají dovolenou. Bez stanice 3 linka jede pomaleji a ostatní jsou přetížení."),
                say("ondrej", "Here is the internal phone list: HR, maintenance, quality, the agency, the director's office. You'll need it.", "Tady máte interní telefonní seznam: personální, údržba, kvalita, agentura, sekretariát ředitelky. Budete ho potřebovat."),
                say("ondrej", "So what do we do, boss? You can call someone, or decide right now.", "Tak co uděláme, šéfe? Můžete někomu zavolat, nebo rozhodnout hned.")
            ],
            label: L("Urgent staffing", "Naléhavé obsazení"),
            title: L("Station 3 is empty.", "Stanice 3 je prázdná."),
            text: L("Call someone who might know a solution, or decide yourself.", "Zavolejte někomu, kdo by mohl znát řešení, nebo rozhodněte sami."),
            ask: L("Hi, it's {name}, the new workshop manager. One of my operators didn't come in and I need someone for station 3 right away. Can you help?",
                   "Dobrý den, tady {name}, nový vedoucí dílny. Nepřišel mi jeden operátor a potřebuji hned někoho na stanici 3. Můžete pomoct?"),
            options: [
                { text: L("Move an operator from packaging (5 min)", "Přesunout operátora z balení (5 min)"), log: L("Moved an operator from packaging to station 3.", "Přesunuli jste operátora z balení na stanici 3."), minutes: 5, set: { staffing: "reassign" } },
                { text: L("Start one operator short", "Začít s jedním operátorem méně"), log: L("Started production one operator short.", "Spustili jste výrobu s jedním operátorem méně."), minutes: 0, set: { staffing: "short" } }
            ],
            calls: {
                vasil: {
                    log: L("Called Vasil. He recommended Petr, a former assembly worker.", "Zavolali jste Vasilovi. Doporučil Petra, bývalého montážního dělníka."),
                    minutes: 4, rep: 2, contact: "petr", helped: true, next: "petr",
                    dialogue: [
                        say("vasil", "Hello? Ah, the manager from this morning! How is the first day going?", "Haló? Á, vedoucí z rána! Jak jde první den?"),
                        say("me", "Honestly? Badly. One operator didn't come and the line starts in fifteen minutes. You said you know half the city…", "Upřímně? Špatně. Jeden operátor nepřišel a linka startuje za čtvrt hodiny. Říkal jste, že znáte půlku města…"),
                        say("vasil", "I can't leave my shift, I have customers all morning. But wait… my friend Petr worked eight years on an assembly line at Škoda.", "Já ze směny odejít nemůžu, mám zákazníky celé dopoledne. Ale počkej… můj kamarád Petr dělal osm let na montážní lince ve Škodovce."),
                        say("vasil", "They closed his department in the spring and he's been looking for work since. He lives in Kobylisy.", "Na jaře mu zrušili oddělení a od té doby hledá práci. Bydlí v Kobylisích."),
                        say("me", "That sounds perfect. How fast could he be here?", "To zní skvěle. Jak rychle by tu mohl být?"),
                        say("vasil", "I'll call him now and send you his number. By tram, about 25 minutes.", "Hned mu zavolám a pošlu ti jeho číslo. Tramvají tak 25 minut."),
                        say("me", "Thank you, Vasil. I owe you a coffee.", "Díky, Vasile. Dlužím vám kafe."),
                        say("vasil", "Two coffees! Good luck, boss.", "Dvě kafe! Hodně štěstí, šéfe.")
                    ]
                },
                lucie: {
                    log: L("Called Lucie from HR. Radka is at home with a sick child; Pavel from packaging is trained for station 3.", "Zavolali jste Lucii z personálního. Radka je doma s nemocným dítětem; Pavel z balení je na stanici 3 zaškolený."),
                    minutes: 3, rep: 1, helped: true, next: "pavel",
                    dialogue: [
                        say("lucie", "HR, Lucie speaking.", "Personální, Lucie u telefonu."),
                        say("me", "Hi Lucie, it's {name}, the new workshop manager. Radka from station 3 didn't come in. Do you know anything?", "Dobrý den, Lucie, tady {name}, nový vedoucí dílny. Radka ze stanice 3 nepřišla. Nevíte něco?"),
                        say("lucie", "Yes, she phoned five minutes ago. Her son has a high fever and she's staying home with him today.", "Ano, volala před pěti minutami. Syn má vysokou horečku a dnes s ním zůstává doma."),
                        say("me", "I understand, family first. Is anyone else trained for station 3?", "Rozumím, rodina má přednost. Je na stanici 3 zaškolený ještě někdo?"),
                        say("lucie", "Let me check the training matrix… Pavel from packaging has had the station 3 certificate since last year.", "Podívám se do matice zaškolení… Pavel z balení má certifikát na stanici 3 od loňska."),
                        say("lucie", "Packaging can manage one person short until 10:00. Then they load the truck.", "Balení zvládne do 10:00 jet o jednoho méně. Pak se nakládá kamion."),
                        say("me", "That helps a lot. Thank you, Lucie!", "To moc pomůže. Děkuju, Lucie!")
                    ]
                },
                agency: {
                    log: L("Called the Flexi agency. A temp worker could come at 8:15.", "Zavolali jste agentuře Flexi. Brigádník by mohl přijet v 8:15."),
                    minutes: 3, next: "agency",
                    dialogue: [
                        say("agency", "Flexi agency, Iveta speaking, good morning!", "Agentura Flexi, Iveta, dobré ráno!"),
                        say("me", "Good morning, it's {name} from CarAutomotive. I urgently need an operator for the assembly line, today.", "Dobré ráno, tady {name} z CarAutomotive. Naléhavě potřebuji operátora na montážní linku, ještě dnes."),
                        say("agency", "Today? One moment… I have Mr. Horák available. He can be with you at 8:15.", "Dnes? Moment… Mám volného pana Horáka. U vás může být v 8:15."),
                        say("me", "Has he ever worked on an assembly line?", "Pracoval už někdy na montážní lince?"),
                        say("agency", "Mostly in warehouses. He'll need training first. And same-day orders have a 30% surcharge.", "Hlavně ve skladech. Bude potřebovat zaškolení. A objednávky na týž den mají příplatek 30 %."),
                        say("me", "Understood. Give me a second to decide.", "Rozumím. Dejte mi vteřinu na rozmyšlenou.")
                    ]
                },
                ondrej: {
                    log: L("Tried to \"call\" Ondřej, who was standing next to you.", "Zkusili jste „zavolat“ Ondřejovi, který stál vedle vás."),
                    minutes: 1, back: true,
                    dialogue: [
                        say("ondrej", "Boss… I'm standing right next to you. And no, I can't conjure up a person either.", "Šéfe… stojím přímo vedle vás. A ne, ani já nevykouzlím člověka."),
                        say("ondrej", "But HR knows who is trained where. And the agency always has someone, just not fast.", "Ale personální ví, kdo je kde zaškolený. A agentura má vždycky někoho, jen ne rychle.")
                    ]
                }
            }
        },
        petr: {
            label: L("Production plan", "Plán výroby"),
            title: L("Petr is ready to come.", "Petr je připravený přijet."),
            text: L("Petr needs about 25 minutes. Production is due to start at 7:30 AM.", "Petr potřebuje asi 25 minut. Výroba má začít v 7:30."),
            options: [
                { text: L("Wait for Petr (25 min)", "Počkat na Petra (25 min)"), log: L("Waited for Petr. The start was delayed, but you got an experienced operator.", "Počkali jste na Petra. Start se zpozdil, ale máte zkušeného operátora."), minutes: 25, set: { staffing: "wait" } },
                { text: L("Thank Petr, move an operator from packaging (5 min)", "Poděkovat Petrovi, přesunout operátora z balení (5 min)"), log: L("Moved an operator from packaging; kept Petr's number for later.", "Přesunuli jste operátora z balení; Petrovo číslo si necháváte na později."), minutes: 5, set: { staffing: "reassign" } },
                { text: L("Start one operator short", "Začít s jedním operátorem méně"), log: L("Started production one operator short.", "Spustili jste výrobu s jedním operátorem méně."), minutes: 0, set: { staffing: "short" } }
            ]
        },
        pavel: {
            label: L("Production plan", "Plán výroby"),
            title: L("Pavel can take station 3.", "Pavel může vzít stanici 3."),
            text: L("He is certified, and packaging can cope until 10:00.", "Má certifikát a balení to do 10:00 zvládne."),
            options: [
                {
                    text: L("Move Pavel to station 3 (2 min)", "Přesunout Pavla na stanici 3 (2 min)"),
                    log: L("Moved Pavel to station 3.", "Přesunuli jste Pavla na stanici 3."), minutes: 2, set: { staffing: "pavel" },
                    dialogue: [
                        say("me", "Pavel, Lucie says you're certified for station 3. Could you take it today?", "Pavle, Lucie říká, že máte certifikát na stanici 3. Vzal byste ji dnes?"),
                        say("ondrej", "Pavel says yes, and he's happy. He's been wanting to get back on the line for months.", "Pavel říká, že ano, a má radost. Už měsíce se chtěl vrátit na linku.")
                    ]
                },
                { text: L("Start one operator short", "Začít s jedním operátorem méně"), log: L("Started production one operator short.", "Spustili jste výrobu s jedním operátorem méně."), minutes: 0, set: { staffing: "short" } }
            ]
        },
        agency: {
            label: L("Production plan", "Plán výroby"),
            title: L("Order the temp worker?", "Objednat brigádníka?"),
            text: L("Mr. Horák can arrive at 8:15 and needs training.", "Pan Horák může přijet v 8:15 a potřebuje zaškolení."),
            options: [
                { text: L("Order him (arrives 8:15)", "Objednat ho (přijede v 8:15)"), log: L("Ordered a temp worker from the agency.", "Objednali jste brigádníka z agentury."), minutes: 45, set: { staffing: "agency" } },
                { text: L("Move an operator from packaging (5 min)", "Přesunout operátora z balení (5 min)"), log: L("Moved an operator from packaging to station 3.", "Přesunuli jste operátora z balení na stanici 3."), minutes: 5, set: { staffing: "reassign" } },
                { text: L("Start one operator short", "Začít s jedním operátorem méně"), log: L("Started production one operator short.", "Spustili jste výrobu s jedním operátorem méně."), minutes: 0, set: { staffing: "short" } }
            ]
        }
    },
    evaluate(s) {
        const o = s.flags.staffing || "short";
        const late = s.time > this.deadline && (o === "reassign" || o === "short" || o === "pavel");
        const lateRep = late ? -3 : 0;
        const lateNote = late ? " " + tr(L("But you arrived late, so the line started late anyway (−3).", "Jenže jste přišli pozdě, takže linka stejně začala pozdě (−3).")) : "";
        const r = {
            pavel: [true, 8, L("Line started on time", "Linka spuštěna včas"), L("You found the trained person through HR. Pavel is happy and packaging copes (+8).", "Přes personální jste našli zaškoleného člověka. Pavel má radost a balení to zvládá (+8).")],
            reassign: [true, 5, L("Production started", "Výroba spuštěna"), L("The line runs; packaging has to manage with one person less (+5).", "Linka běží; balení musí vystačit s o jednoho méně (+5).")],
            wait: [false, -5, L("Production delayed", "Výroba zpožděna"), L("Petr clearly knows the job, but the line started late (−5). You've gained a skilled contact.", "Petr práci zjevně rozumí, ale linka začala pozdě (−5). Získali jste šikovný kontakt.")],
            agency: [false, -8, L("Major delay", "Velké zpoždění"), L("The temp came at 8:15 and needed training. Expensive and slow (−8).", "Brigádník přišel v 8:15 a potřeboval zaškolit. Drahé a pomalé (−8).")],
            short: [false, -10, L("Operational risk", "Provozní riziko"), L("The schedule is kept, but the team is overloaded. Quality risks grow (−10).", "Harmonogram drží, ale tým je přetížený. Rizika v kvalitě rostou (−10).")]
        }[o];
        if (o === "short") s.flags.overload = true;
        const status = late ? L("Line started late", "Linka začala pozdě") : r[2];
        return { success: r[0] && !late, rep: r[1] + lateRep, status, message: tr(r[3]) + lateNote };
    }
},

/* 3 — The conveyor stopped */
{
    type: "steps",
    day: 1,
    startTime: 13 * 60,
    deadline: 14 * 60,
    timeLimit: STEP_TIME,
    eyebrow: L("Monday afternoon", "Pondělí odpoledne"),
    title: L("The conveyor stopped", "Dopravník stojí"),
    intro: L("After lunch, Ondřej runs into your office.", "Po obědě vám do kanceláře vběhne Ondřej."),
    start: "breakdown",
    steps: {
        breakdown: {
            dialogue: [
                say("ondrej", "Boss! Conveyor 2 has stopped. There's a smell of burning from the motor.", "Šéfe! Dopravník 2 se zastavil. Od motoru je cítit spálenina."),
                say("me", "Is anyone hurt? Did someone touch it?", "Nikdo není zraněný? Sahal na to někdo?"),
                say("ondrej", "No, we hit the emergency stop right away. But parts are piling up at station 4.", "Ne, hned jsme zmáčkli nouzové zastavení. Ale díly se hromadí na stanici 4."),
                say("ondrej", "Our electrician is on holiday this week, and Karel from maintenance is at a training course in Brno.", "Náš elektrikář má tento týden dovolenou a Karel z údržby je na školení v Brně."),
                say("me", "How long can we run without the conveyor?", "Jak dlouho to bez dopravníku vydržíme?"),
                say("ondrej", "We can carry parts by hand at half speed. But we'll be about 100 panels behind by the end of the shift.", "Můžeme nosit díly ručně, poloviční rychlostí. Ale do konce směny budeme asi o 100 panelů pozadu."),
                say("ondrej", "And nobody may open that motor without a qualified electrician. Rules are rules.", "A ten motor nesmí nikdo otevřít bez kvalifikovaného elektrikáře. Předpisy jsou předpisy.")
            ],
            label: L("Breakdown", "Porucha"),
            title: L("Conveyor 2 is down.", "Dopravník 2 je mimo provoz."),
            text: L("You need a qualified electrician, a spare motor, or a way to keep producing.", "Potřebujete kvalifikovaného elektrikáře, náhradní motor, nebo způsob, jak vyrábět dál."),
            ask: L("Hi, it's {name} from CarAutomotive. A conveyor motor just burned out and our electrician is away. Could you help?",
                   "Dobrý den, tady {name} z CarAutomotive. Právě nám shořel motor dopravníku a elektrikář je pryč. Můžete pomoct?"),
            options: [
                { text: L("Carry parts by hand at half speed", "Nosit díly ručně poloviční rychlostí"), log: L("The team carries parts by hand at half speed.", "Tým nosí díly ručně poloviční rychlostí."), minutes: 5, set: { breakdown: "manual" } },
                { text: L("Stop the line and wait for Karel tomorrow", "Zastavit linku a čekat zítra na Karla"), log: L("Stopped the line until tomorrow.", "Zastavili jste linku do zítřka."), minutes: 0, set: { breakdown: "stop" } }
            ],
            calls: {
                karel: {
                    log: L("Called Karel: there's a spare motor in the maintenance cage, but you need an electrician.", "Zavolali jste Karlovi: v kleci údržby je náhradní motor, ale potřebujete elektrikáře."),
                    minutes: 4, rep: 1, back: true, set: { karelAdvice: true },
                    dialogue: [
                        say("karel", "Karel… sorry, I'm whispering, I'm in a lecture in Brno. What's burning?", "Karel… promiňte, šeptám, jsem na přednášce v Brně. Co hoří?"),
                        say("me", "Conveyor 2. The motor stopped and it smells burnt.", "Dopravník 2. Motor se zastavil a je cítit spálenina."),
                        say("karel", "Then don't let anyone reset the breaker. The winding may be damaged and it could catch fire.", "Tak ať nikdo nenahazuje jistič. Vinutí může být poškozené a mohlo by to chytit."),
                        say("karel", "There's a spare motor in the maintenance cage. The gatekeeper has the key. A good electrician swaps it in under an hour.", "V kleci údržby je náhradní motor. Klíč má vrátný. Šikovný elektrikář ho vymění do hodiny."),
                        say("karel", "Our contract service company is slow, they'd come tonight at best. Don't you know any electrician yourself?", "Naše smluvní servisní firma je pomalá, přijela by nejdřív večer. Neznáte sám nějakého elektrikáře?"),
                        say("me", "Maybe I do. Thanks, Karel, go back to your lecture.", "Možná znám. Díky, Karle, vraťte se na přednášku.")
                    ]
                },
                marek: (s) => ({
                    log: L("Called Marek. He came and replaced the motor.", "Zavolali jste Markovi. Přijel a vyměnil motor."),
                    minutes: s.flags.karelAdvice ? 40 : 60, rep: 3, helped: true, set: { breakdown: "marek" },
                    dialogue: [
                        say("marek", "Marek speaking. Oh, the manager from the bus! Did you make it on time this morning?", "Marek. Á, vedoucí z autobusu! Stihl jste to ráno?"),
                        say("me", "Just about. Marek, I need help: a conveyor motor burned out and our electrician is on holiday.", "Tak tak. Marku, potřebuju pomoct: shořel nám motor dopravníku a elektrikář má dovolenou."),
                        say("marek", "What kind of motor? Do you have a spare?", "Jaký motor? Máte náhradní?"),
                        s.flags.karelAdvice
                            ? say("me", "Yes, Karel from maintenance says there's one in the maintenance cage.", "Ano, Karel z údržby říká, že je jeden v kleci údržby.")
                            : say("me", "I'm not sure… I think maintenance has one somewhere.", "Nevím jistě… myslím, že údržba nějaký někde má."),
                        say("marek", "I'm finishing a job in Libeň, I can be there in 20 minutes. A motor swap takes me about half an hour.", "Dodělávám zakázku v Libni, za 20 minut můžu být u vás. Výměna motoru mi zabere asi půl hodiny."),
                        say("marek", "Have the gatekeeper ready, I'll need a visitor badge and a safety briefing.", "Připravte vrátného, budu potřebovat návštěvní kartu a bezpečnostní instruktáž."),
                        say("me", "Done. Thank you, Marek, you're saving my day!", "Zařídím. Děkuju, Marku, zachraňujete mi den!"),
                        say("marek", "Save it for the invoice!", "Poděkujete mi u faktury!")
                    ]
                }),
                svoboda: {
                    log: L("Called Ing. Svoboda. Their service partner can come at 5 PM.", "Zavolali jste Ing. Svobodovi. Jejich servisní partner může přijet v 17:00."),
                    minutes: 3, next: "service",
                    dialogue: [
                        say("svoboda", "Svoboda, good afternoon.", "Svoboda, dobré odpoledne."),
                        say("me", "Good afternoon, it's {name} from CarAutomotive. We have a burned conveyor motor. Can you help?", "Dobré odpoledne, tady {name} z CarAutomotive. Shořel nám motor dopravníku. Můžete pomoct?"),
                        say("svoboda", "We sell guide rails and bearings, not motors. But our service partner ElektroServis has a technician free at 5 PM.", "My prodáváme lišty a ložiska, ne motory. Ale náš servisní partner ElektroServis má volného technika v 17:00."),
                        say("me", "That's four hours away…", "To je za čtyři hodiny…"),
                        say("svoboda", "I know. Monday is always busy. Shall I book it?", "Já vím. Pondělí je vždycky nabité. Mám to objednat?")
                    ]
                }
            }
        },
        service: {
            label: L("Breakdown", "Porucha"),
            title: L("Book the 5 PM technician?", "Objednat technika na 17:00?"),
            text: L("Until then the line would run at half speed.", "Do té doby by linka jela poloviční rychlostí."),
            options: [
                { text: L("Book ElektroServis, carry parts by hand until then", "Objednat ElektroServis, do té doby nosit díly ručně"), log: L("Booked ElektroServis for 5 PM.", "Objednali jste ElektroServis na 17:00."), minutes: 2, set: { breakdown: "service" } },
                { text: L("Carry parts by hand at half speed", "Nosit díly ručně poloviční rychlostí"), log: L("The team carries parts by hand at half speed.", "Tým nosí díly ručně poloviční rychlostí."), minutes: 5, set: { breakdown: "manual" } },
                { text: L("Stop the line and wait for Karel tomorrow", "Zastavit linku a čekat zítra na Karla"), log: L("Stopped the line until tomorrow.", "Zastavili jste linku do zítřka."), minutes: 0, set: { breakdown: "stop" } }
            ]
        }
    },
    evaluate(s) {
        const b = s.flags.breakdown || "stop";
        if (b !== "marek") s.flags.backlog = true;
        const r = {
            marek: [true, 8, L("Line running again", "Linka opět běží"), L("Marek replaced the motor. The stop lasted about an hour and you won't fall behind (+8).", "Marek vyměnil motor. Odstávka trvala asi hodinu a nebudete pozadu (+8).")],
            service: [false, -4, L("Repaired in the evening", "Opraveno večer"), L("The technician fixed it at 5 PM. The shift fell about 80 panels behind (−4).", "Technik to v 17:00 opravil. Směna je asi o 80 panelů pozadu (−4).")],
            manual: [false, -5, L("Half speed", "Poloviční rychlost"), L("The team carried parts all afternoon. Tired people, 100 panels behind (−5).", "Tým celé odpoledne nosil díly. Unavení lidé, 100 panelů pozadu (−5).")],
            stop: [false, -12, L("Line stopped", "Linka stojí"), L("Half a shift without production. The backlog will hurt later this week (−12).", "Půl směny bez výroby. Skluz bude bolet ještě tento týden (−12).")]
        }[b];
        return { success: r[0], rep: r[1], status: r[2], message: tr(r[3]) };
    }
},

/* ======================= TUESDAY ======================= */

/* 4 — Water through the ceiling */
{
    type: "steps",
    day: 2,
    startTime: 7 * 60 + 40,
    deadline: 8 * 60,
    timeLimit: STEP_TIME,
    eyebrow: L("Tuesday morning", "Úterý ráno"),
    title: L("Water through the ceiling", "Voda stropem"),
    intro: L("You're at work. At 8:00 AM you have the weekly planning meeting. Your phone rings: an unknown number.",
             "Jste v práci. V 8:00 máte týdenní plánovací poradu. Zvoní vám telefon: neznámé číslo."),
    start: "leak",
    steps: {
        leak: {
            dialogue: [
                say("novotny", "Good morning, Novotný, from the flat below yours. Water is dripping from my ceiling! Right above the bathroom!", "Dobré ráno, Novotný, z bytu pod vámi. Kape mi voda ze stropu! Přímo nad koupelnou!"),
                say("me", "Oh no… I'm at work, I left at seven. Everything was fine.", "Ale ne… Jsem v práci, odcházel jsem v sedm. Všechno bylo v pořádku."),
                say("novotny", "Well, it isn't fine now! The wet patch is getting bigger every minute. My wife is putting buckets everywhere.", "No, teď v pořádku není! Mokrá skvrna se každou minutou zvětšuje. Žena všude rozestavuje kbelíky."),
                say("me", "I'm so sorry. The main valve is under the kitchen sink, but someone has to get into my flat.", "Moc se omlouvám. Hlavní ventil je pod dřezem v kuchyni, ale někdo se musí dostat do bytu."),
                say("novotny", "Then do something! If it reaches the lights, there'll be a short circuit.", "Tak něco udělejte! Jestli to doteče ke světlům, bude zkrat."),
                say("me", "Give me a few minutes. I'll sort it out.", "Dejte mi pár minut. Vyřeším to.")
            ],
            label: L("At home", "Doma"),
            title: L("Water is leaking into the flat below.", "Voda teče do bytu pod vámi."),
            text: L("Who can get into your flat and close the valve? The planning meeting starts at 8:00 AM.", "Kdo se dostane do vašeho bytu a zavře ventil? Porada začíná v 8:00."),
            ask: L("Hi, it's {name}. Sorry to call so early: water is leaking from my flat and I'm at work. Could you help?",
                   "Ahoj, tady {name}. Promiň, že volám tak brzo: z bytu mi teče voda a já jsem v práci. Nemohl bys pomoct?"),
            options: [
                { text: L("Go home yourself (60 min, you miss the meeting)", "Jet domů sám (60 min, zmeškáte poradu)"), log: L("Went home to close the water.", "Jeli jste domů zavřít vodu."), minutes: 60, set: { leak: "home" }, next: (s) => (s.flags.plumber ? null : "plumber") },
                { text: L("Tell Mr. Novotný you'll deal with it tonight", "Říct panu Novotnému, že to vyřešíte večer"), log: L("Told the neighbour you'd deal with it tonight.", "Řekli jste sousedovi, že to vyřešíte večer."), minutes: 0, set: { leak: "ignore" } }
            ],
            calls: {
                hana: {
                    log: L("Called Mrs. Hana. She had a spare key and closed the water.", "Zavolali jste paní Haně. Měla náhradní klíč a zavřela vodu."),
                    minutes: 8, helped: true, set: { leak: "hana" }, next: (s) => (s.flags.plumber ? null : "plumber"),
                    dialogue: [
                        say("hana", "Hello, Dvořáková speaking.", "Haló, Dvořáková."),
                        say("me", "Mrs. Hana, it's {name}, from the second floor. I carried your shopping yesterday.", "Paní Hano, tady {name}, z druhého patra. Včera jsem vám nesl nákup."),
                        say("hana", "Of course I remember, such a kind young person! What's happened?", "Samozřejmě si pamatuju, takový hodný člověk! Copak se stalo?"),
                        say("me", "Water is leaking from my bathroom into Mr. Novotný's flat, and I'm at work. Does anyone in the building have a key to my flat?", "Z mé koupelny teče voda k panu Novotnému a já jsem v práci. Nemá někdo v domě klíč od mého bytu?"),
                        say("hana", "The previous tenant left a spare key with me, and nobody ever changed the lock. Let me look… yes, here it is!", "Předchozí nájemník mi nechal náhradní klíč a zámek nikdo neměnil. Podívám se… ano, tady je!"),
                        say("me", "Wonderful! The main valve is under the kitchen sink, the red handle. Turn it to the right.", "Báječné! Hlavní ventil je pod dřezem v kuchyni, červená páčka. Otočte ji doprava."),
                        say("hana", "Give me two minutes, the stairs aren't my friends anymore… Done! The water has stopped. It's the pipe under your washbasin.", "Dejte mi dvě minutky, schody už nejsou můj kamarád… Hotovo! Voda přestala. Je to trubka pod umyvadlem."),
                        say("me", "Mrs. Hana, you're a hero. I'll bring you a cake.", "Paní Hano, jste hrdinka. Přinesu vám dort."),
                        say("hana", "Bring a plumber first, dear!", "Nejdřív přineste instalatéra, zlatíčko!")
                    ]
                },
                eva: {
                    log: L("Called Eva. She drove over with your spare key.", "Zavolali jste Evě. Přijela s náhradním klíčem."),
                    minutes: 5, helped: true, set: { leak: "eva" }, next: (s) => (s.flags.plumber ? null : "plumber"),
                    dialogue: [
                        say("eva", "Hi! It's early, is something wrong?", "Ahoj! Je brzo, děje se něco?"),
                        say("me", "Water is leaking from my flat into the neighbour's. You still have my spare key, right?", "Z mého bytu teče voda k sousedovi. Pořád máš můj náhradní klíč, že jo?"),
                        say("eva", "Yes, in the car. But I'm in Kladno, it's forty minutes to your place, and I have a client at nine…", "Jo, v autě. Ale jsem v Kladně, k tobě je to čtyřicet minut a v devět mám klienta…"),
                        say("me", "Please, Eva. The neighbour is going crazy.", "Prosím, Evo. Soused šílí."),
                        say("eva", "Okay, okay. I'll call my boss and go. But you owe me. You're babysitting Kuba on Saturday!", "Dobře, dobře. Zavolám šéfovi a jedu. Ale máš to u mě. V sobotu hlídáš Kubu!"),
                        say("me", "Deal. Thank you, sis!", "Platí. Díky, ségra!")
                    ]
                },
                vasil: {
                    log: L("Vasil drove you home and back.", "Vasil vás odvezl domů a zpátky."),
                    minutes: 35, helped: true, set: { leak: "vasil" }, next: (s) => (s.flags.plumber ? null : "plumber"),
                    dialogue: [
                        say("vasil", "Boss! How's the factory?", "Šéfe! Jak je ve fabrice?"),
                        say("me", "The factory's fine, my flat isn't. Water is leaking into the neighbour's and I have to get home and back fast.", "Fabrika je v pohodě, byt ne. Teče mi voda k sousedovi a musím se rychle dostat domů a zpátky."),
                        say("vasil", "I'm five minutes from you. I'll wait outside your house and bring you back. 35 minutes in total, I promise.", "Jsem pět minut od vás. Počkám před domem a vezmu vás zpátky. Celkem 35 minut, slibuju."),
                        say("me", "You're a lifesaver, Vasil.", "Vasile, zachraňujete mi život."),
                        say("vasil", "That's three coffees now!", "To už jsou tři kafe!")
                    ]
                },
                marek: {
                    log: L("Marek gave you the number of Tomáš, a plumber.", "Marek vám dal číslo na Tomáše, instalatéra."),
                    minutes: 2, contact: "tomas", back: true,
                    dialogue: [
                        say("marek", "Marek. What's up?", "Marek. Co je?"),
                        say("me", "Water is leaking from my bathroom into the flat below. Do you do plumbing too?", "Z koupelny mi teče voda do bytu pod námi. Děláš i vodu?"),
                        say("marek", "Water and electricity are not friends, so no. But my buddy Tomáš is a plumber, a good one. I'll send you his number.", "Voda a elektřina nejsou kamarádi, takže ne. Ale můj kámoš Tomáš je instalatér, dobrej. Pošlu ti jeho číslo."),
                        say("marek", "But first someone has to close the main valve. Is anyone at home?", "Ale nejdřív musí někdo zavřít hlavní ventil. Je někdo doma?")
                    ]
                },
                tomas: {
                    log: L("Booked Tomáš the plumber for 5:30 PM.", "Objednali jste instalatéra Tomáše na 17:30."),
                    minutes: 3, helped: true, set: { plumber: "tomas" }, back: true,
                    dialogue: [
                        say("tomas", "Tomáš, plumbing and heating.", "Tomáš, voda-topení."),
                        say("me", "Hello, I have your number from Marek. A pipe in my bathroom is leaking.", "Dobrý den, číslo mám od Marka. V koupelně mi teče trubka."),
                        say("tomas", "Marek's friend, so I'll make time. Is the water closed?", "Kamarád od Marka, tak si udělám čas. Je voda zavřená?"),
                        say("me", "Not yet, I'm working on it.", "Ještě ne, řeším to."),
                        say("tomas", "Close it first. I can come at 5:30 PM and fix the pipe. See you!", "Nejdřív ji zavřete. V 17:30 můžu přijet a trubku opravit. Na shledanou!")
                    ]
                }
            }
        },
        plumber: {
            label: L("At home", "Doma"),
            title: L("The water is off. Now the pipe.", "Voda je zavřená. Teď trubka."),
            text: L("The pipe under the washbasin is cracked. Until it's fixed, you have no water at home.", "Trubka pod umyvadlem je prasklá. Dokud ji neopravíte, nemáte doma vodu."),
            ask: L("Hi, it's {name}. I have a cracked pipe in my bathroom. Do you know a plumber?", "Ahoj, tady {name}. Mám prasklou trubku v koupelně. Neznáš instalatéra?"),
            options: [
                { text: L("Find an emergency plumber online (expensive)", "Najít pohotovostního instalatéra na internetu (drahé)"), log: L("Ordered an emergency plumber for 4,500 CZK.", "Objednali jste pohotovostního instalatéra za 4 500 Kč."), minutes: 10, set: { plumber: "online" } },
                { text: L("Fix it yourself at the weekend", "Opravit to sám o víkendu"), log: L("Decided to fix the pipe yourself at the weekend.", "Rozhodli jste se opravit trubku o víkendu sami."), minutes: 0, set: { plumber: "weekend" } }
            ],
            calls: {
                marek: {
                    log: L("Marek gave you the number of Tomáš, a plumber.", "Marek vám dal číslo na Tomáše, instalatéra."),
                    minutes: 2, contact: "tomas", back: true,
                    dialogue: [
                        say("marek", "Marek. What's up?", "Marek. Co je?"),
                        say("me", "I need a plumber, a cracked pipe under my washbasin. Do you know someone reliable?", "Potřebuju instalatéra, praskla mi trubka pod umyvadlem. Neznáš někoho spolehlivého?"),
                        say("marek", "Tomáš. He did my mum's whole bathroom. Fair prices, never late. I'm sending you his number.", "Tomáš. Dělal mámě celou koupelnu. Férové ceny, nikdy nepřijde pozdě. Posílám ti číslo.")
                    ]
                },
                tomas: (s) => ({
                    log: L("Booked Tomáš the plumber for 5:30 PM.", "Objednali jste instalatéra Tomáše na 17:30."),
                    minutes: 3, helped: true, set: { plumber: "tomas" },
                    dialogue: [
                        say("tomas", "Tomáš, plumbing and heating.", "Tomáš, voda-topení."),
                        say("me", "Hello, Marek gave me your number. I have a cracked pipe under the washbasin; the water is off now.", "Dobrý den, číslo mám od Marka. Mám prasklou trubku pod umyvadlem, voda je teď zavřená."),
                        say("tomas", "Marek's friend, so I'll make time. Plastic or metal?", "Kamarád od Marka, tak si udělám čas. Plast, nebo kov?"),
                        say("me", "Honestly, I have no idea. The house is from the seventies.", "Upřímně nemám tušení. Dům je ze sedmdesátých let."),
                        say("tomas", "Then old steel, probably. I'll bring both. I can be there at 5:30 PM.", "Tak nejspíš stará ocel. Vezmu obojí. V 17:30 můžu být u vás."),
                        s.flags.leak === "hana"
                            ? say("me", "If I'm late, Mrs. Hana from the third floor has a key.", "Kdybych se zpozdil, klíč má paní Hana ze třetího patra.")
                            : say("me", "I'll be home by then.", "To už budu doma."),
                        say("tomas", "Fine. About 1,500 crowns with material. See you!", "Dobře. S materiálem tak 1 500 korun. Na shledanou!")
                    ]
                })
            }
        }
    },
    evaluate(s) {
        const leak = s.flags.leak || "ignore";
        const plumber = s.flags.plumber;
        let rep, status, msg, success = true;
        if (leak === "hana") { rep = 6; status = L("Solved from work", "Vyřešeno z práce"); msg = L("Mrs. Hana closed the water. You made it to the planning meeting and impressed everyone with your calm (+6).", "Paní Hana zavřela vodu. Stihli jste poradu a všechny jste zaujali klidem (+6)."); }
        else if (leak === "eva") { rep = 3; status = L("Solved by family", "Vyřešila rodina"); msg = L("Eva closed the water. More damage downstairs, but you made the meeting (+3).", "Eva zavřela vodu. Dole je větší škoda, ale poradu jste stihli (+3)."); }
        else if (leak === "vasil") { rep = 0; status = L("Quick trip home", "Rychlá cesta domů"); msg = L("Vasil got you home and back in 35 minutes. You missed the start of the meeting (0).", "Vasil vás za 35 minut dovezl domů a zpátky. Začátek porady jste zmeškali (0)."); }
        else if (leak === "home") { rep = -6; status = L("Missed the meeting", "Zmeškaná porada"); msg = L("You closed the water yourself, but the planning meeting went on without you (−6).", "Vodu jste zavřeli sami, ale porada proběhla bez vás (−6)."); success = false; }
        else { rep = -10; status = L("Damage at the neighbour's", "Škoda u souseda"); msg = L("Mr. Novotný called the landlord and the fire brigade. His ceiling is ruined, and the story went round the whole building (−10).", "Pan Novotný zavolal pronajímatele i hasiče. Strop má zničený a příběh obletěl celý dům (−10)."); success = false; }
        let extra = "";
        if (leak !== "ignore") {
            if (plumber === "tomas") { rep += 2; extra = tr(L(" Tomáš fixed the pipe the same evening (+2).", " Tomáš trubku ještě večer opravil (+2).")); }
            else if (plumber === "online") { extra = tr(L(" The emergency plumber was expensive, but it works.", " Pohotovostní instalatér byl drahý, ale funguje to.")); }
            else { rep -= 2; extra = tr(L(" No water at home until the weekend. You come to work tired (−2).", " Až do víkendu nemáte doma vodu. Chodíte do práce unavení (−2).")); }
        }
        return { success, rep, status, message: tr(msg) + extra };
    }
},

/* 5 — Quality alarm */
{
    type: "steps",
    day: 2,
    startTime: 10 * 60,
    deadline: 11 * 60,
    timeLimit: STEP_TIME,
    eyebrow: L("Tuesday, mid-morning", "Úterý dopoledne"),
    title: L("Quality alarm", "Poplach v kvalitě"),
    intro: L("The truck to the customer leaves at 11:00 AM.", "Kamion k zákazníkovi odjíždí v 11:00."),
    onStart(s) {
        if (s.flags.overload) {
            changeRep(-5);
            addLog(tr(L("Yesterday's short-staffed line produced extra scrap (−5 reputation).", "Včerejší linka bez jednoho člověka vyrobila víc zmetků (−5 reputace).")));
        }
    },
    start: "alarm",
    steps: {
        alarm: {
            dialogue: [
                say("jitka", "Excuse me, are you the new manager? I'm Jitka, quality. I'm afraid I have bad news.", "Promiňte, vy jste nový vedoucí? Jitka, kvalita. Bohužel nesu špatnou zprávu."),
                say("jitka", "Three of the last twenty door panels have scratches on the visible side. The customer rejects any scratch longer than 5 mm.", "Tři z posledních dvaceti dveřních panelů mají škrábance na pohledové straně. Zákazník odmítá každý škrábanec delší než 5 mm."),
                say("me", "When does the next truck leave?", "Kdy odjíždí další kamion?"),
                say("jitka", "At 11:00. There are already 300 panels on the pallets.", "V 11:00. Na paletách už je 300 panelů."),
                (s) => s.contacts.includes("petr") && s.flags.staffing === "wait"
                    ? say("petr", "Sorry to interrupt, I spotted it first. The scratches are always on the left edge, in the same place.", "Promiňte, že vstupuju, všiml jsem si toho první. Škrábance jsou vždycky na levé hraně, na stejném místě.")
                    : null,
                say("jitka", "It's your decision. But whatever you decide, I need it in writing.", "Je to vaše rozhodnutí. Ale ať rozhodnete jakkoli, potřebuju to písemně.")
            ],
            label: L("Quality", "Kvalita"),
            title: L("What is your first reaction?", "Jaká je vaše první reakce?"),
            text: L("Every minute the line runs, it may produce more scratched panels.", "Každou minutu, kdy linka běží, mohou vznikat další poškrábané panely."),
            options: [
                { text: L("Stop the line and find the cause (15 min)", "Zastavit linku a najít příčinu (15 min)"), log: L("Stopped the line to find the root cause.", "Zastavili jste linku a hledali příčinu."), minutes: 15, next: "cause" },
                { text: L("Keep running, add 100% inspection at the end of the line", "Nechat běžet a zavést 100% kontrolu na konci linky"), log: L("Kept the line running with 100% end-of-line inspection.", "Linka běží dál se 100% kontrolou na konci."), minutes: 5, set: { quality: "inspect" } },
                { text: L("Keep running, deal with it later", "Nechat běžet, vyřešit to později"), log: L("Ignored the defect for now.", "Vadu jste prozatím ignorovali."), minutes: 0, set: { quality: "ignore" } }
            ]
        },
        cause: {
            label: L("Root cause", "Příčina"),
            title: L("Cause found: a worn guide rail at station 4.", "Příčina: opotřebovaná vodicí lišta na stanici 4."),
            text: (s) => s.flags.overload
                ? L("The rail scratches the panels, and the overloaded operator is rushing, which makes it worse. The warehouse system says: no spare rail in stock.",
                    "Lišta škrábe panely a přetížený operátor spěchá, což vše zhoršuje. Skladový systém hlásí: náhradní lišta není skladem.")
                : L("The rail scratches the panels. The warehouse system says: no spare rail in stock.",
                    "Lišta škrábe panely. Skladový systém hlásí: náhradní lišta není skladem."),
            ask: L("Hi, it's {name}. We have a worn guide rail at station 4 and no spare in stock. Any idea?", "Dobrý den, tady {name}. Na stanici 4 máme opotřebovanou vodicí lištu a žádnou náhradní skladem. Nějaký nápad?"),
            options: [
                { text: L("Temporary fix: adjust and tape the rail (5 min)", "Provizorium: seřídit a přelepit lištu (5 min)"), log: L("Applied a temporary fix to the rail.", "Provizorně jste opravili lištu."), minutes: 5, set: { quality: "temp" } },
                { text: L("Restart with 100% inspection", "Rozjet linku se 100% kontrolou"), log: L("Restarted with 100% inspection.", "Linka jede se 100% kontrolou."), minutes: 5, set: { quality: "inspect" } }
            ],
            calls: {
                karel: {
                    log: L("Karel found an old spare rail in the old warehouse and fitted it.", "Karel našel ve starém skladu náhradní lištu a namontoval ji."),
                    minutes: 25, rep: 2, helped: true, set: { quality: "fixed" },
                    dialogue: [
                        say("karel", "Karel, maintenance. I'm back from Brno. Did you survive the motor yesterday?", "Karel, údržba. Jsem zpátky z Brna. Přežili jste včera ten motor?"),
                        say("me", "Somehow. Now I need a guide rail for station 4. The system says zero in stock.", "Nějak. Teď potřebuju vodicí lištu na stanici 4. Systém hlásí nula kusů."),
                        say("karel", "The system lies. Two years ago I put one spare in the old warehouse, shelf B4. Nobody ever entered it.", "Systém lže. Před dvěma lety jsem jednu náhradní dal do starého skladu, regál B4. Nikdo ji nezapsal."),
                        say("me", "Karel, I could kiss you.", "Karle, já bych vás nejradši objal."),
                        say("karel", "Please don't. My guys will fit it in twenty minutes. And then let's enter it in the system properly, okay?", "To radši ne. Kluci ji namontují za dvacet minut. A pak ji konečně pořádně zapíšeme do systému, ano?")
                    ]
                },
                svoboda: {
                    log: L("Ordered an express rail from Ing. Svoboda, delivered at 1 PM.", "Objednali jste expresní lištu od Ing. Svobody, dodání ve 13:00."),
                    minutes: 5, helped: true, set: { quality: "express" },
                    dialogue: [
                        say("svoboda", "Svoboda, good morning.", "Svoboda, dobré dopoledne."),
                        say("me", "Good morning, {name} again. Today I really need something you sell: a guide rail for line 1, station 4.", "Dobrý den, zase {name}. Dnes opravdu potřebuji něco, co prodáváte: vodicí lištu na linku 1, stanici 4."),
                        say("svoboda", "Type GL-400? We have it in stock. Express courier, it'll be with you by 1 PM.", "Typ GL-400? Máme skladem. Expresní kurýr, u vás bude do 13:00."),
                        say("me", "And the price?", "A cena?"),
                        say("svoboda", "With express delivery, 4,800 crowns. I'll send the order confirmation to your email.", "S expresní dopravou 4 800 korun. Potvrzení objednávky vám pošlu e-mailem.")
                    ]
                },
                jitka: {
                    log: L("Jitka advised inspecting the last 2 hours of production and writing a deviation report.", "Jitka doporučila zkontrolovat poslední 2 hodiny výroby a sepsat protokol o odchylce."),
                    minutes: 5, rep: 1, back: true, set: { documented: true },
                    dialogue: [
                        say("jitka", "Jitka.", "Jitka."),
                        say("me", "It's the guide rail at station 4. What do you recommend from the quality side?", "Je to vodicí lišta na stanici 4. Co doporučujete z pohledu kvality?"),
                        say("jitka", "Two things. Check all panels from the last two hours, not just the pallets. And write a deviation report.", "Dvě věci. Zkontrolujte všechny panely z posledních dvou hodin, nejen palety. A sepište protokol o odchylce."),
                        say("jitka", "If the customer ever asks, the report shows that we found it, stopped it and fixed it. That protects you.", "Kdyby se zákazník někdy ptal, protokol ukáže, že jsme to našli, zastavili a opravili. To vás chrání."),
                        say("me", "Thank you. I'll do both.", "Děkuju. Udělám obojí.")
                    ]
                }
            }
        }
    },
    evaluate(s) {
        const q = s.flags.quality || "ignore";
        const doc = s.flags.documented ? 2 : 0;
        const docNote = doc ? tr(L(" The deviation report is filed (+2).", " Protokol o odchylce je založený (+2).")) : "";
        const r = {
            fixed: [true, 10, L("Defect eliminated", "Vada odstraněna"), L("Karel's forgotten spare rail saved the day. Only good parts go to the customer (+10).", "Karlova zapomenutá lišta zachránila den. K zákazníkovi jdou jen dobré díly (+10).")],
            express: [true, 6, L("Fixed by 1 PM", "Opraveno do 13:00"), L("The new rail arrived at 1 PM. Until then you inspected every panel (+6).", "Nová lišta dorazila ve 13:00. Do té doby jste kontrolovali každý panel (+6).")],
            temp: [true, 4, L("Temporary fix", "Provizorní řešení"), L("The tape holds for now. A real fix is still needed (+4).", "Páska zatím drží. Skutečná oprava je ale pořád potřeba (+4).")],
            inspect: [true, 2, L("Under control", "Pod kontrolou"), L("Bad parts are caught, but the cause is still there (+2).", "Vadné díly zachytíte, ale příčina trvá (+2).")],
            ignore: [false, -15, L("Hidden risk", "Skryté riziko"), L("Scratched panels are on the way to the customer. This will come back to you (−15).", "Poškrábané panely jsou na cestě k zákazníkovi. To se vám vrátí (−15).")]
        }[q];
        if (q === "ignore") s.flags.hiddenDefect = true;
        return { success: r[0], rep: r[1] + doc, status: r[2], message: tr(r[3]) + docNote };
    }
},

/* ======================= WEDNESDAY ======================= */

/* 6 — The shift swap */
{
    type: "steps",
    day: 3,
    startTime: 9 * 60,
    deadline: 9 * 60 + 30,
    timeLimit: STEP_TIME,
    eyebrow: L("Wednesday morning", "Středa ráno"),
    title: L("The shift swap", "Výměna směny"),
    intro: L("Two operators are waiting at your office door. Both look upset.", "U dveří kanceláře čekají dva operátoři. Oba vypadají rozrušeně."),
    start: "conflict",
    steps: {
        conflict: {
            dialogue: [
                say("radek", "Boss, have you got a minute? It's about Friday.", "Šéfe, máte chvilku? Jde o pátek."),
                say("radek", "My daughter has her first school concert on Friday at 3 PM. She's been practising the violin for half a year.", "Dcera má v pátek v 15:00 první školní koncert. Půl roku cvičí na housle."),
                say("radek", "Jana promised me last week that she'd swap shifts with me. Now she says she can't.", "Jana mi minulý týden slíbila, že si se mnou vymění směnu. Teď říká, že nemůže."),
                say("jana", "That's not fair, Radek. I said maybe. And yesterday the hospital gave my mother an appointment for Friday afternoon.", "To není fér, Radku. Řekla jsem možná. A mamince včera v nemocnici dali termín na pátek odpoledne."),
                say("jana", "She can't go alone after her operation. I'm the only one in the family who drives.", "Po operaci nemůže jít sama. Jsem v rodině jediná, kdo řídí."),
                say("radek", "And I covered for you twice this month!", "A já jsem tě tento měsíc dvakrát zastoupil!"),
                say("jana", "I know, and I'm grateful. But this is my mum.", "Já vím a jsem ti vděčná. Ale tohle je moje máma."),
                say("me", "Okay, stop, both of you. You both have serious reasons. Give me a moment.", "Dobře, dost, oba dva. Oba máte vážné důvody. Dejte mi chvilku."),
                say("jana", "The problem is that someone has to work station 5 on Friday afternoon.", "Problém je, že někdo musí v pátek odpoledne dělat stanici 5.")
            ],
            label: L("People", "Lidé"),
            title: L("Who will work station 5 on Friday afternoon?", "Kdo bude v pátek odpoledne na stanici 5?"),
            text: L("Both Radek and Jana need Friday afternoon off. Finding a third person would solve it.", "Radek i Jana potřebují volné páteční odpoledne. Vyřešil by to třetí člověk."),
            ask: L("Hi, it's {name}. I need someone for station 5 this Friday afternoon. Any idea?", "Dobrý den, tady {name}. Potřebuji někoho na stanici 5 na páteční odpoledne. Nějaký nápad?"),
            options: [
                {
                    text: L("Offer the shift to Pavel from packaging", "Nabídnout směnu Pavlovi z balení"), condition: (s) => s.flags.ondrejTip,
                    log: L("Pavel took the Friday afternoon shift.", "Pavel vzal páteční odpolední směnu."), minutes: 5, set: { swap: "pavel" },
                    dialogue: [
                        say("me", "Pavel, would you take station 5 on Friday afternoon? Overtime rates.", "Pavle, vzal byste v pátek odpoledne stanici 5? Za přesčasový příplatek."),
                        say("ondrej", "Pavel is grinning: \"Every crown counts before a wedding!\"", "Pavel se usmívá od ucha k uchu: „Před svatbou se hodí každá koruna!“")
                    ]
                },
                {
                    text: L("Cover station 5 yourself on Friday", "Vzít stanici 5 v pátek sám"),
                    log: L("You will work station 5 yourself on Friday.", "V pátek budete na stanici 5 sami."), minutes: 0, set: { swap: "self" },
                    dialogue: [
                        say("me", "I'll do it myself. A manager should know every station anyway.", "Vezmu to sám. Vedoucí by stejně měl znát každou stanici."),
                        say("radek", "Seriously? Thank you! I'll bring you a video of the concert.", "Vážně? Děkuju! Přinesu vám video z koncertu."),
                        say("jana", "Thank you. I didn't expect that.", "Děkuju. To jsem nečekala.")
                    ]
                },
                {
                    text: L("Jana keeps her afternoon off, Radek works", "Jana má volno, Radek pracuje"),
                    log: L("Decided that Jana gets Friday off and Radek works.", "Rozhodli jste, že Jana má v pátek volno a Radek pracuje."), minutes: 0, set: { swap: "jana" },
                    dialogue: [
                        say("me", "Jana, a medical appointment has priority. Radek, I'm sorry.", "Jano, lékařský termín má přednost. Radku, je mi líto."),
                        say("radek", "Fine. I'll explain it to my daughter somehow.", "Dobře. Nějak to dceři vysvětlím.")
                    ]
                },
                {
                    text: L("Tell them to sort it out themselves", "Říct jim, ať si to vyřeší sami"),
                    log: L("Told Jana and Radek to sort it out themselves.", "Řekli jste Janě a Radkovi, ať si to vyřeší sami."), minutes: 0, set: { swap: "ignore" },
                    dialogue: [
                        say("radek", "Great. Thanks for nothing.", "Skvělé. Díky za nic."),
                        say("jana", "I thought a manager was supposed to manage.", "Myslela jsem, že vedoucí má vést.")
                    ]
                }
            ],
            calls: {
                lucie: {
                    log: L("Lucie explained the leave rules.", "Lucie vysvětlila pravidla dovolené."),
                    minutes: 4, rep: 1, back: true, set: { lucieRules: true },
                    dialogue: [
                        say("lucie", "HR, Lucie.", "Personální, Lucie."),
                        say("me", "Lucie, Radek wants Friday afternoon off for his daughter's concert, and Jana needs to take her mother to hospital. What do the rules say?", "Lucie, Radek chce páteční odpoledne volno na dceřin koncert a Jana potřebuje vzít maminku do nemocnice. Co říkají pravidla?"),
                        say("lucie", "Radek still has three days of leave. Our internal rule is to ask two days ahead, so if he asks today, it's valid.", "Radek má ještě tři dny dovolené. Podle naší směrnice se žádá dva dny předem, takže když požádá dnes, platí to."),
                        say("lucie", "Jana is entitled to time off to accompany a close family member to the doctor. She just needs confirmation from the hospital.", "Jana má nárok na volno k doprovodu člena rodiny k lékaři. Stačí potvrzení z nemocnice."),
                        say("lucie", "So legally they can both be off. The question is only who will work station 5.", "Takže podle pravidel můžou mít volno oba. Otázka je jen, kdo bude na stanici 5."),
                        say("me", "That's helpful. Thank you.", "To pomohlo. Děkuju.")
                    ]
                },
                ondrej: {
                    log: L("Ondřej suggested Pavel from packaging.", "Ondřej navrhl Pavla z balení."),
                    minutes: 3, back: true, set: { ondrejTip: true },
                    dialogue: [
                        say("ondrej", "Ondřej. Let me guess: Radek and Jana?", "Ondřej. Hádám: Radek a Jana?"),
                        say("me", "You guessed right. Any idea?", "Trefa. Nějaký nápad?"),
                        say("ondrej", "Between us: Radek is reliable, he never says no to overtime. And Jana's mother had a serious operation.", "Mezi námi: Radek je spolehlivý, nikdy neodmítne přesčas. A Janina maminka měla vážnou operaci."),
                        say("ondrej", "Pavel from packaging, the one who's certified for station 3, also knows station 5. And he's saving for his wedding.", "Pavel z balení, ten s certifikátem na trojku, umí i stanici 5. A šetří na svatbu."),
                        say("me", "So he might like an extra shift. Thanks!", "Takže by mohl stát o směnu navíc. Díky!")
                    ]
                },
                petr: {
                    log: L("Petr will work station 5 on Friday afternoon.", "Petr vezme v pátek odpoledne stanici 5."),
                    minutes: 3, rep: 2, helped: true, set: { swap: "petr" },
                    dialogue: [
                        say("petr", "Petr speaking.", "Petr, prosím."),
                        say("me", "Petr, it's {name}. Would you work station 5 this Friday afternoon?", "Petře, tady {name}. Vzal byste v pátek odpoledne stanici 5?"),
                        say("petr", "Station 5, the hinge mounting? I did that for three years at Škoda. Sure, I'll be there.", "Pětka, montáž pantů? Tu jsem dělal ve Škodovce tři roky. Jasně, budu tam."),
                        say("me", "You're saving a little girl's violin concert, you know.", "Víte, že tím zachraňujete jeden houslový koncert?"),
                        say("petr", "Then I'm doubly happy. My son played the violin too. Badly, but with passion!", "Tak to mám dvojnásobnou radost. Můj syn taky hrál na housle. Špatně, ale s vášní!")
                    ]
                },
                agency: {
                    log: L("Booked a temp worker for Friday afternoon.", "Objednali jste brigádníka na páteční odpoledne."),
                    minutes: 3, set: { swap: "agency" },
                    dialogue: [
                        say("agency", "Flexi, Iveta speaking.", "Flexi, Iveta."),
                        say("me", "Hi Iveta, I need someone for station 5 on Friday afternoon.", "Dobrý den, Iveto, potřebuji někoho na stanici 5 na páteční odpoledne."),
                        say("agency", "For Friday I can find someone. But nobody we have knows your station 5.", "Na pátek někoho najdu. Ale nikdo z našich vaši stanici 5 nezná."),
                        say("me", "Book them anyway, we'll train them on Thursday.", "Objednejte ho i tak, ve čtvrtek ho zaškolíme.")
                    ]
                }
            }
        }
    },
    evaluate(s) {
        const sw = s.flags.swap || "ignore";
        const bonus = s.flags.lucieRules && sw !== "ignore" ? 1 : 0;
        if (sw === "ignore") s.flags.teamConflict = true;
        const r = {
            petr: [true, 8, L("Everyone is happy", "Všichni spokojení"), L("Petr covers station 5. Radek goes to the concert and Jana goes to the hospital (+8).", "Petr vezme stanici 5. Radek jde na koncert, Jana do nemocnice (+8).")],
            pavel: [true, 7, L("Everyone is happy", "Všichni spokojení"), L("Pavel earns extra for his wedding and both colleagues get their afternoon (+7).", "Pavel si přivydělá na svatbu a oba kolegové mají volno (+7).")],
            self: [true, 4, L("You covered it yourself", "Zaskočili jste sami"), L("The team respects you, but your Friday will be long (+4).", "Tým si vás váží, ale pátek budete mít dlouhý (+4).")],
            agency: [true, 1, L("Temp worker booked", "Objednán brigádník"), L("Both colleagues are free; the temp will need training (+1).", "Oba kolegové mají volno; brigádník bude potřebovat zaškolit (+1).")],
            jana: [false, -3, L("Someone lost", "Někdo prohrál"), L("A fair decision, but Radek is disappointed and the team noticed (−3).", "Férové rozhodnutí, ale Radek je zklamaný a tým si toho všiml (−3).")],
            ignore: [false, -8, L("Conflict in the team", "Konflikt v týmu"), L("By lunchtime the whole shift has taken sides. The atmosphere is bad (−8).", "Do oběda se celá směna rozdělila na dva tábory. Atmosféra je špatná (−8).")]
        }[sw];
        return { success: r[0], rep: r[1] + bonus, status: r[2], message: tr(r[3]) };
    }
},

/* 7 — The kindergarten */
{
    type: "steps",
    day: 3,
    startTime: 15 * 60 + 30,
    deadline: 15 * 60 + 45,
    timeLimit: STEP_TIME,
    eyebrow: L("Wednesday afternoon", "Středa odpoledne"),
    title: L("The kindergarten", "Školka"),
    intro: L("At 3:45 PM you have your first meeting with the director. Your sister is calling.", "V 15:45 máte první schůzku s ředitelkou. Volá vám sestra."),
    start: "pickup",
    steps: {
        pickup: {
            dialogue: [
                say("eva", "Hi, it's me. I have a huge problem. There's been an accident on the D1. I'm stuck near Mirošovice and nothing is moving.", "Ahoj, to jsem já. Mám obrovský problém. Na D1 je nehoda, stojím u Mirošovic a nic se nehýbe."),
                say("eva", "Somebody has to pick up Kuba from the kindergarten by 4:30. Martin is in Germany until Friday.", "Někdo musí do 16:30 vyzvednout Kubu ze školky. Martin je až do pátku v Německu."),
                say("me", "Eva, I have a meeting with the director at 3:45. My first one.", "Evo, v 15:45 mám schůzku s ředitelkou. Svou první."),
                say("eva", "I know, I'm sorry. Apart from us, you're the only one on the kindergarten's list. They won't hand him over to anyone else.", "Já vím, promiň. Kromě nás jsi jediný na seznamu ve školce. Nikomu jinému ho nevydají."),
                say("eva", "Please. He gets scared when he's the last one there.", "Prosím. Bojí se, když tam zůstane poslední."),
                (s) => s.flags.leak === "eva"
                    ? say("eva", "I drove forty minutes for your flood yesterday, remember?", "Včera jsem kvůli tvé povodni jela čtyřicet minut, pamatuješ?")
                    : null,
                say("me", "Give me a minute. I'll call you back.", "Dej mi minutku. Zavolám ti zpátky.")
            ],
            label: L("Family", "Rodina"),
            title: L("Meeting at 3:45, kindergarten closes at 4:30.", "Schůzka v 15:45, školka zavírá v 16:30."),
            text: L("The kindergarten is 25 minutes away. If you go, you'll miss the meeting, unless you arrange something.", "Školka je 25 minut daleko. Když pojedete, zmeškáte schůzku, pokud něco nezařídíte."),
            ask: L("Hi, it's {name}. I have a family emergency and a meeting with the director at the same time. Can you help?", "Ahoj, tady {name}. Mám rodinnou nouzi a zároveň schůzku s ředitelkou. Můžeš pomoct?"),
            options: [
                { text: L("Leave now without telling anyone", "Odjet hned a nikomu nic neříct"), log: L("Left for the kindergarten without telling anyone.", "Odjeli jste do školky a nikomu nic neřekli."), minutes: 60, set: { pickup: "leave" } },
                {
                    text: L("Stay for the meeting and tell Eva you can't", "Zůstat na schůzce a říct Evě, že nemůžete"),
                    log: L("Told Eva you can't pick up Kuba.", "Řekli jste Evě, že Kubu vyzvednout nemůžete."), minutes: 0, set: { pickup: "refuse", evaUpset: true },
                    dialogue: [
                        say("me", "Eva, I'm sorry. I can't miss my first meeting with the director.", "Evo, promiň. Nemůžu zmeškat první schůzku s ředitelkou."),
                        say("eva", "…Fine. I'll call the kindergarten and tell them I'll be late. Kuba will be waiting with the teacher.", "…Dobře. Zavolám do školky, že přijedu pozdě. Kuba bude čekat s paní učitelkou."),
                        say("eva", "I hope that meeting is worth it.", "Doufám, že ta schůzka za to stojí.")
                    ]
                }
            ],
            calls: {
                klara: {
                    log: L("Klára moved your meeting to tomorrow at 7:45 AM.", "Klára vám přesunula schůzku na zítřek na 7:45."),
                    minutes: 3, rep: 1, helped: true, set: { pickup: "klara" },
                    dialogue: [
                        say("klara", "Director's office, Klára speaking.", "Sekretariát ředitelky, Klára."),
                        say("me", "Hi Klára, it's {name}. I'm really sorry, I have a family emergency: I have to pick up my nephew from the kindergarten.", "Dobrý den, Kláro, tady {name}. Moc se omlouvám, mám rodinnou nouzi: musím vyzvednout synovce ze školky."),
                        say("klara", "Thank you for calling before the meeting, not after. She really hates people who just don't show up.", "Děkuji, že voláte před schůzkou, a ne po ní. Lidi, co prostě nepřijdou, opravdu nesnáší."),
                        say("klara", "She has a free slot tomorrow at 7:45 AM. I'll move you there. Could you email her your shift numbers today?", "Zítra v 7:45 má volno. Přesunu vás tam. Pošlete jí dnes e-mailem čísla ze směny?"),
                        say("me", "Of course, within an hour. Thank you so much.", "Samozřejmě, do hodiny. Moc děkuji."),
                        say("klara", "Go. And drive carefully.", "Jeďte. A jeďte opatrně.")
                    ]
                },
                ondrej: (s) => s.flags.swap === "ignore"
                    ? {
                        log: L("Ondřej refused to cover the meeting for you.", "Ondřej odmítl zastoupit vás na schůzce."),
                        minutes: 2, back: true,
                        dialogue: [
                            say("ondrej", "Ondřej.", "Ondřej."),
                            say("me", "Ondřej, could you present the shift numbers to the director instead of me? I have a family emergency.", "Ondřeji, mohl byste místo mě představit ředitelce čísla ze směny? Mám rodinnou nouzi."),
                            say("ondrej", "Sorry, boss. After this morning's fight between Radek and Jana I'm putting out fires all over the shift.", "Promiňte, šéfe. Po ranní hádce Radka s Janou hasím požáry po celé směně."),
                            say("ondrej", "Maybe next time you should sort things out yourself.", "Možná byste příště měl věci řešit sám.")
                        ]
                    }
                    : {
                        log: L("Ondřej presented the shift numbers to the director for you.", "Ondřej za vás představil ředitelce čísla ze směny."),
                        minutes: 3, helped: true, set: { pickup: "ondrej" },
                        dialogue: [
                            say("ondrej", "Ondřej.", "Ondřej."),
                            say("me", "Ondřej, could you present the shift numbers to the director instead of me? I have a family emergency.", "Ondřeji, mohl byste místo mě představit ředitelce čísla ze směny? Mám rodinnou nouzi."),
                            say("ondrej", "Of course. I know those numbers by heart, I've been here twelve years.", "Jasně. Ta čísla znám nazpaměť, jsem tu dvanáct let."),
                            say("ondrej", "Go. And thanks for this morning with Radek and Jana. The team noticed.", "Jeďte. A díky za ráno s Radkem a Janou. Tým si toho všiml.")
                        ]
                    },
                hana: {
                    log: L("Mrs. Hana can't pick up Kuba; she isn't on the list.", "Paní Hana Kubu vyzvednout nemůže; není na seznamu."),
                    minutes: 2, back: true,
                    dialogue: [
                        say("hana", "Dvořáková.", "Dvořáková."),
                        say("me", "Mrs. Hana, would you be able to pick up my nephew from the kindergarten?", "Paní Hano, mohla byste vyzvednout mého synovce ze školky?"),
                        say("hana", "I'd love to, dear, but they won't give a child to a stranger. And that's right, I taught for forty years.", "Ráda bych, zlatíčko, ale cizímu člověku dítě nevydají. A je to tak správně, učila jsem čtyřicet let."),
                        say("hana", "You'll have to go yourself. Just tell your boss honestly. People respect that.", "Budete muset jet sám. Jen to šéfové řekněte na rovinu. Lidi si toho cení.")
                    ]
                },
                vasil: {
                    log: L("Vasil drove you to the kindergarten and back.", "Vasil vás odvezl do školky a zpátky."),
                    minutes: 40, helped: true, set: { pickup: "vasil" },
                    dialogue: [
                        say("vasil", "Boss! What needs saving today?", "Šéfe! Co dnes zachraňujeme?"),
                        say("me", "My nephew. The kindergarten in Modřany, and back to the factory as fast as possible.", "Synovce. Školka v Modřanech a co nejrychleji zpátky do fabriky."),
                        say("vasil", "I'm at the petrol station near you. Two minutes. And I know a shortcut that avoids the traffic.", "Stojím na pumpě kousek od vás. Dvě minuty. A znám zkratku, která se vyhne zácpě."),
                        say("me", "If I'm back by 4:30, I'll catch the end of the meeting.", "Když budu zpátky do půl páté, stihnu konec schůzky."),
                        say("vasil", "Then let's go! The kid can choose the music.", "Tak jedem! Malej si může vybrat hudbu.")
                    ]
                },
                lucie: {
                    log: L("Lucie said you can take a few hours off, but you must tell your boss.", "Lucie řekla, že si můžete vzít pár hodin volna, ale musíte to říct nadřízené."),
                    minutes: 2, back: true,
                    dialogue: [
                        say("lucie", "HR, Lucie.", "Personální, Lucie."),
                        say("me", "Lucie, can I leave work early today because of a family emergency?", "Lucie, můžu dnes kvůli rodinné nouzi odejít z práce dřív?"),
                        say("lucie", "Yes, you can take a few hours off. But you must tell your manager first. In your case that's the director.", "Ano, můžete si vzít pár hodin volna. Ale musíte to předem říct nadřízenému. Ve vašem případě ředitelce."),
                        say("lucie", "Her assistant Klára manages her calendar.", "Její kalendář má na starosti asistentka Klára.")
                    ]
                }
            }
        }
    },
    evaluate(s) {
        const p = s.flags.pickup || "refuse";
        const r = {
            klara: [true, 5, L("Family and work", "Rodina i práce"), L("You warned the director's office in time. Kuba got an ice cream, and the meeting is tomorrow (+5).", "Včas jste dali vědět sekretariátu. Kuba dostal zmrzlinu a schůzka je zítra (+5).")],
            ondrej: [true, 4, L("The team covered you", "Tým vás podržel"), L("Ondřej presented the numbers perfectly. The director noticed that your team trusts you (+4).", "Ondřej představil čísla perfektně. Ředitelka si všimla, že vám tým důvěřuje (+4).")],
            vasil: [true, 1, L("Back just in time", "Zpátky na poslední chvíli"), L("You came in for the last ten minutes of the meeting, a bit breathless (+1).", "Přišli jste na posledních deset minut schůzky, trochu zadýchaní (+1).")],
            leave: [false, -8, L("No-show", "Nepřišli jste"), L("The director waited ten minutes, then left. Nobody knew where you were (−8).", "Ředitelka čekala deset minut a pak odešla. Nikdo nevěděl, kde jste (−8).")],
            refuse: [false, 2, L("Meeting done, sister upset", "Schůzka ano, sestra naštvaná"), L("The meeting went well (+2). Kuba waited at the kindergarten until 5:15 PM. Eva isn't speaking to you.", "Schůzka proběhla dobře (+2). Kuba čekal ve školce do 17:15. Eva s vámi nemluví.")]
        }[p];
        return { success: r[0], rep: r[1], status: r[2], message: tr(r[3]) };
    }
},

/* ======================= THURSDAY ======================= */

/* 8 — The extra order */
{
    type: "steps",
    day: 4,
    startTime: 8 * 60,
    deadline: 9 * 60,
    timeLimit: STEP_TIME,
    eyebrow: L("Thursday morning", "Čtvrtek ráno"),
    title: L("The extra order", "Objednávka navíc"),
    intro: L("A call from the customer, AutoWerk.", "Volá zákazník, AutoWerk."),
    start: "order",
    steps: {
        order: {
            dialogue: [
                say("becker", "Good morning, Becker, AutoWerk purchasing. I'll get straight to the point: we have a problem.", "Dobrý den, Becker, nákup AutoWerk. Půjdu rovnou k věci: máme problém."),
                say("becker", "Our second supplier had a fire in their paint shop. We need 200 extra door panels by tomorrow, Friday, 2 PM.", "Náš druhý dodavatel měl požár v lakovně. Potřebujeme 200 dveřních panelů navíc do zítřka, do pátku 14:00."),
                say("me", "200 on top of the normal order? That's almost a whole extra shift.", "200 navíc k běžné objednávce? To je skoro celá směna navíc."),
                say("becker", "I know. If we don't get them, our line in Zwickau stops. That costs us a fortune, and we'll remember who helped.", "Vím. Pokud je nedostaneme, zastaví se nám linka ve Zwickau. To nás bude stát majlant a budeme si pamatovat, kdo pomohl."),
                (s) => s.flags.backlog
                    ? say("me", "I have to be honest: after Monday's breakdown we're already behind schedule.", "Musím být upřímný: po pondělní poruše už jsme ve skluzu.")
                    : null,
                (s) => s.flags.hiddenDefect
                    ? say("becker", "And by the way, our incoming inspection found scratched panels from Tuesday. We'll talk about that later.", "A mimochodem, naše vstupní kontrola našla poškrábané panely z úterka. O tom si promluvíme později.")
                    : null,
                say("becker", "So, can you do it? I need an answer this morning.", "Tak co, zvládnete to? Odpověď potřebuju dnes dopoledne.")
            ],
            label: L("Customer", "Zákazník"),
            title: L("200 extra panels by Friday 2 PM?", "200 panelů navíc do pátku 14:00?"),
            text: L("Your normal spare capacity is about 80 panels. Promise only what you can deliver.", "Běžná volná kapacita je asi 80 panelů. Slibujte jen to, co dodáte."),
            options: [
                { text: L("Promise all 200 panels", "Slíbit všech 200 panelů"), log: L("Promised Mr. Becker all 200 panels.", "Slíbili jste panu Beckerovi všech 200 panelů."), minutes: 5, set: { promise: "all" }, next: "capacity" },
                { text: L("Offer 120 by Friday and 80 on Monday", "Nabídnout 120 do pátku a 80 v pondělí"), log: L("Offered 120 panels by Friday and 80 on Monday.", "Nabídli jste 120 panelů do pátku a 80 v pondělí."), minutes: 5, set: { promise: "partial" }, next: "capacity",
                  dialogue: [
                      say("me", "I can't promise 200 honestly. I can promise 120 by Friday 2 PM and the remaining 80 on Monday morning.", "200 vám poctivě slíbit nemůžu. Můžu slíbit 120 do pátku 14:00 a zbývajících 80 v pondělí ráno."),
                      say("becker", "Hmm. 120 keeps our line running until Monday. A clear answer, I like that. Agreed.", "Hm. 120 udrží naši linku v chodu do pondělí. Jasná odpověď, to se mi líbí. Platí.")
                  ] },
                { text: L("Refuse politely", "Zdvořile odmítnout"), log: L("Politely refused the extra order.", "Zdvořile jste odmítli objednávku navíc."), minutes: 3, set: { promise: "refuse" },
                  dialogue: [
                      say("me", "I'm sorry, Mr. Becker. With our current capacity we can't do it without risking your normal order.", "Je mi líto, pane Beckere. S naší kapacitou to nezvládneme bez rizika pro vaši běžnou objednávku."),
                      say("becker", "I understand. Disappointing, but honest. I'll try elsewhere.", "Rozumím. Zklamání, ale poctivé. Zkusím to jinde.")
                  ] }
            ]
        },
        capacity: {
            label: L("Capacity", "Kapacita"),
            title: L("Find the capacity.", "Najděte kapacitu."),
            text: (s) => L(
                `Planned extra panels: ${capacity(s)} of ${capacityNeed(s)} needed. Call people who can add capacity, then start production.`,
                `Plánováno panelů navíc: ${capacity(s)} z potřebných ${capacityNeed(s)}. Zavolejte lidem, kteří mohou přidat kapacitu, a pak spusťte výrobu.`
            ),
            ask: L("Hi, it's {name}. We have a big extra order for tomorrow. Can you help us produce more?", "Dobrý den, tady {name}. Máme na zítřek velkou objednávku navíc. Můžete nám pomoct vyrobit víc?"),
            options: [
                { text: L("Order overtime for the whole shift", "Nařídit přesčas celé směně"), log: L("Ordered overtime for the whole shift.", "Nařídili jste přesčas celé směně."), minutes: 5, set: { forced: true } },
                { text: L("That's it, start production", "To stačí, spustit výrobu"), log: L("Started the extra production.", "Spustili jste výrobu navíc."), minutes: 0 }
            ],
            calls: {
                ondrej: (s) => ({
                    log: s.flags.swap === "ignore"
                        ? L("Ondřej found only a few volunteers (+30 panels).", "Ondřej našel jen pár dobrovolníků (+30 panelů).")
                        : L("Ondřej organised volunteers for overtime (+60 panels).", "Ondřej zorganizoval dobrovolníky na přesčas (+60 panelů)."),
                    minutes: 4, helped: true, back: true, set: { helpOndrej: true },
                    dialogue: [
                        say("ondrej", "Ondřej.", "Ondřej."),
                        say("me", "Ondřej, we need extra panels by tomorrow. Would people stay longer today, voluntarily?", "Ondřeji, do zítřka potřebujeme panely navíc. Zůstali by lidi dnes déle, dobrovolně?"),
                        s.flags.swap === "ignore"
                            ? say("ondrej", "After Wednesday's mess? A few will stay. Don't expect miracles.", "Po té středeční šlamastyce? Pár jich zůstane. Nečekejte zázraky.")
                            : say("ondrej", "If it's voluntary and you stay with them, most of them will. And pizza wouldn't hurt.", "Když to bude dobrovolné a zůstanete s nimi, většina zůstane. A pizza by neuškodila."),
                        say("me", "Pizza is on me.", "Pizza jde za mnou.")
                    ]
                }),
                petr: {
                    log: L("Petr will work an extra shift (+40 panels).", "Petr vezme směnu navíc (+40 panelů)."),
                    minutes: 3, helped: true, back: true, set: { helpPetr: true },
                    dialogue: [
                        say("petr", "Petr.", "Petr."),
                        say("me", "Petr, could you work this evening and tomorrow morning? We have an urgent order.", "Petře, mohl byste dnes večer a zítra ráno? Máme naléhavou zakázku."),
                        say("petr", "Count me in. I need the money for rent anyway. Which station?", "Počítejte se mnou. Peníze na nájem se hodí. Která stanice?"),
                        say("me", "Wherever you're needed. You're the one who knows them all.", "Kde bude potřeba. Vy je přece umíte všechny.")
                    ]
                },
                agency: {
                    log: L("Two temp workers for packaging (+30 panels).", "Dva brigádníci na balení (+30 panelů)."),
                    minutes: 3, back: true, set: { helpAgency: true },
                    dialogue: [
                        say("agency", "Flexi, Iveta.", "Flexi, Iveta."),
                        say("me", "Iveta, I need two people for packaging from 2 PM today until tomorrow.", "Iveto, potřebuji dva lidi na balení od dnešních 14:00 do zítřka."),
                        say("agency", "Packaging is easy, they can do that without training. I'll send them.", "Balení je jednoduché, to zvládnou bez zaškolení. Pošlu je."),
                        say("me", "Great. That frees two trained people for the line.", "Výborně. Tím se mi uvolní dva zaškolení lidé na linku.")
                    ]
                },
                karel: {
                    log: L("Karel postponed planned maintenance to Saturday (+40 panels).", "Karel odložil plánovanou údržbu na sobotu (+40 panelů)."),
                    minutes: 3, helped: true, back: true, set: { helpKarel: true },
                    dialogue: [
                        say("karel", "Maintenance, Karel.", "Údržba, Karel."),
                        say("me", "Karel, is there any maintenance planned on line 1 today or tomorrow?", "Karle, je na lince 1 dnes nebo zítra plánovaná nějaká údržba?"),
                        say("karel", "Yes, three hours on press 2 tomorrow morning. Why?", "Ano, zítra ráno tři hodiny na lisu 2. Proč?"),
                        say("me", "Could it wait until Saturday? We need every hour of production.", "Počkalo by to do soboty? Potřebujeme každou hodinu výroby."),
                        say("karel", "It's routine, it can wait. But Saturday means overtime for my guys. You'll sign it.", "Je to rutina, počká to. Ale sobota znamená přesčas pro moje kluky. Podepíšete mi to.")
                    ]
                },
                lucie: {
                    log: L("Lucie explained the overtime rules.", "Lucie vysvětlila pravidla přesčasů."),
                    minutes: 3, back: true, set: { lucieOvertime: true },
                    dialogue: [
                        say("lucie", "HR, Lucie.", "Personální, Lucie."),
                        say("me", "Lucie, can I simply order overtime for the whole shift today?", "Lucie, můžu dnes prostě nařídit přesčas celé směně?"),
                        say("lucie", "You can order up to 8 hours a week per person. But for a one-off rush, voluntary overtime works much better.", "Nařídit můžete nejvýš 8 hodin týdně na člověka. Ale na jednorázový nával funguje mnohem líp dobrovolný přesčas."),
                        say("lucie", "Ordered overtime on a day's notice makes people angry. They have kids and plans.", "Přesčas nařízený ze dne na den lidi naštve. Mají děti a plány.")
                    ]
                },
                jitka: {
                    log: L("Jitka warned you: no shortcuts on inspection.", "Jitka varovala: žádné zkratky při kontrole."),
                    minutes: 2, back: true,
                    dialogue: [
                        say("jitka", "Jitka.", "Jitka."),
                        say("me", "We're producing an extra order under time pressure. Anything I should know?", "Vyrábíme pod tlakem objednávku navíc. Něco, co bych měl vědět?"),
                        say("jitka", "Yes: rushed work makes scratches. No shortcuts on inspection, even at 1:55 PM tomorrow.", "Ano: spěch dělá škrábance. Žádné zkratky při kontrole, ani zítra v 13:55.")
                    ]
                }
            }
        }
    },
    evaluate(s) {
        const p = s.flags.promise || "refuse";
        if (p === "refuse") {
            return { success: false, rep: -3, status: L("Order refused", "Objednávka odmítnuta"), message: tr(L("Mr. Becker is disappointed but appreciates your honesty (−3).", "Pan Becker je zklamaný, ale oceňuje upřímnost (−3).")) };
        }
        const cap = capacity(s), need = capacityNeed(s);
        const ok = cap >= need;
        s.flags.delivery = ok ? "ok" : "failed";
        let rep = ok ? (p === "all" ? 12 : 8) : (p === "all" ? -12 : -6);
        let msg = ok
            ? L(`You planned ${cap} panels for ${need} promised. AutoWerk will get everything on time (${signed(rep)}).`, `Naplánovali jste ${cap} panelů na ${need} slíbených. AutoWerk dostane vše včas (${signed(rep)}).`)
            : L(`Only ${cap} panels planned for ${need} promised. You broke a promise to the customer (${signed(rep)}).`, `Naplánováno jen ${cap} panelů na ${need} slíbených. Porušili jste slib zákazníkovi (${signed(rep)}).`);
        let extra = "";
        if (s.flags.forced) {
            rep -= 4;
            extra = tr(L(" Ordered overtime on a day's notice upset the team (−4).", " Přesčas nařízený ze dne na den naštval tým (−4)."));
        }
        return { success: ok, rep, status: ok ? L("Order secured", "Zakázka zajištěna") : L("Promise at risk", "Slib v ohrožení"), message: tr(msg) + extra };
    }
},

/* ======================= FRIDAY ======================= */

/* 9 — Snow */
{
    type: "steps",
    day: 5,
    startTime: 6 * 60 + 30,
    deadline: 7 * 60 + 30,
    timeLimit: STEP_TIME,
    eyebrow: L("Friday, early morning", "Pátek, brzy ráno"),
    title: L("Snow calamity", "Sněhová kalamita"),
    intro: L("Overnight, 40 cm of snow fell. Your phone rings at 6:30 AM.", "Přes noc napadlo 40 cm sněhu. V 6:30 vám zvoní telefon."),
    start: "snow",
    steps: {
        snow: {
            dialogue: [
                say("ondrej", "Boss, sorry for the early call. Have you looked out of the window?", "Šéfe, promiňte, že volám tak brzo. Díval jste se z okna?"),
                say("me", "Snow everywhere… The radio says the regional buses aren't running.", "Všude sníh… V rádiu hlásili, že nejezdí regionální autobusy."),
                say("ondrej", "Exactly. Five of our people from Horní Lhota are stuck at the bus stop. Without them we can't run the line.", "Přesně. Pět našich lidí z Horní Lhoty trčí na zastávce. Bez nich linku nerozjedeme."),
                (s) => s.flags.promise && s.flags.promise !== "refuse"
                    ? say("ondrej", "And today at 2 PM is the AutoWerk delivery…", "A dnes ve 14:00 je ta dodávka pro AutoWerk…")
                    : null,
                say("me", "How far is Horní Lhota?", "Jak daleko je Horní Lhota?"),
                say("ondrej", "Twelve kilometres. The main road is ploughed, it's just the buses that don't run.", "Dvanáct kilometrů. Hlavní silnice je protažená, jen nejezdí autobusy."),
                say("me", "Tell them to wait at the stop. I'll find them a ride.", "Ať počkají na zastávce. Seženu jim odvoz.")
            ],
            label: L("Transport", "Doprava"),
            title: L("Five operators can't get to work.", "Pět operátorů se nedostane do práce."),
            text: (s) => L(
                `Transport arranged for ${snowRides(s)} of 5 people. Production should start at 7:30 AM.`,
                `Odvoz zajištěn pro ${snowRides(s)} z 5 lidí. Výroba má začít v 7:30.`
            ),
            ask: L("Hi, it's {name}. Sorry for calling so early: five of my people are stuck in the snow in Horní Lhota. Can you help?", "Dobré ráno, tady {name}. Promiňte, že volám tak brzo: pět mých lidí uvízlo ve sněhu v Horní Lhotě. Můžete pomoct?"),
            options: [
                { text: L("Start production with whoever is here", "Spustit výrobu s tím, kdo tu je"), log: L("Started production at 7:30.", "Spustili jste výrobu v 7:30."), minutes: 5, set: { snow: "start" } },
                { text: L("Delay the start by two hours", "Posunout start o dvě hodiny"), log: L("Delayed the start by two hours.", "Posunuli jste start o dvě hodiny."), minutes: 120, set: { snow: "delay" } }
            ],
            calls: {
                vasil: {
                    log: L("Vasil and a colleague will bring 4 people from Horní Lhota.", "Vasil s kolegou přivezou 4 lidi z Horní Lhoty."),
                    minutes: 3, helped: true, back: true, set: { snowVasil: true },
                    dialogue: [
                        say("vasil", "Boss! You're up early. Let me guess: snow?", "Šéfe! Brzy vzhůru. Hádám: sníh?"),
                        say("me", "Five of my people are stuck in Horní Lhota. The buses aren't running.", "Pět mých lidí trčí v Horní Lhotě. Nejezdí autobusy."),
                        say("vasil", "Snow is the best business! My colleague Ahmed and I will take two cars. Four people for sure, maybe five if they squeeze.", "Sníh je nejlepší byznys! Vezmu kolegu Ahmeda, pojedeme dvěma auty. Čtyři lidi určitě, pět, když se namačkají."),
                        say("vasil", "Send me the bus stop address. We're there in twenty minutes.", "Pošli mi adresu zastávky. Za dvacet minut jsme tam."),
                        say("me", "Vasil, I owe you much more than coffee now.", "Vasile, teď už vám dlužím mnohem víc než kafe."),
                        say("vasil", "Then make me your official driver! Bye!", "Tak ze mě udělej oficiálního řidiče! Ahoj!")
                    ]
                },
                lucie: {
                    log: L("Lucie approved taxis paid by the company.", "Lucie schválila taxíky na náklady firmy."),
                    minutes: 2, back: true, set: { taxiApproved: true },
                    dialogue: [
                        say("lucie", "Lucie… it's half past six, is something on fire?", "Lucie… je půl sedmé, hoří něco?"),
                        say("me", "Snow. Five people stuck in Horní Lhota. Can the company pay for transport?", "Sníh. Pět lidí trčí v Horní Lhotě. Může firma zaplatit dopravu?"),
                        say("lucie", "In a calamity, yes. Taxi or private drivers, just keep the receipts. I'll approve it in the system.", "Při kalamitě ano. Taxi nebo soukromí řidiči, jen schovejte účtenky. Schválím to v systému.")
                    ]
                },
                eva: (s) => s.flags.evaUpset
                    ? {
                        log: L("Eva didn't want to help.", "Eva nechtěla pomoct."), minutes: 2, back: true,
                        dialogue: [
                            say("eva", "Oh, now you need me? Kuba waited at the kindergarten until a quarter past five on Wednesday.", "Aha, teď mě potřebuješ? Kuba ve středu čekal ve školce do čtvrt na šest."),
                            say("me", "Eva, I'm sorry about Wednesday. Really.", "Evo, mrzí mě středa. Opravdu."),
                            say("eva", "We'll talk about it at the weekend. Not now.", "Promluvíme si o víkendu. Teď ne.")
                        ]
                    }
                    : {
                        log: L("Eva's husband Martin will bring 2 people in his 4x4.", "Evin manžel Martin přiveze 2 lidi svou čtyřkolkou."), minutes: 3, helped: true, back: true, set: { snowEva: true },
                        dialogue: [
                            say("eva", "Hi, you're up early!", "Ahoj, ty jsi nějak brzo vzhůru!"),
                            say("me", "I have five operators stuck in the snow in Horní Lhota.", "Mám pět operátorů zapadlých ve sněhu v Horní Lhotě."),
                            say("eva", "Martin came back from Germany last night. He has the 4x4 and he drives through Lhota anyway. He can take two.", "Martin se včera vrátil z Německa. Má čtyřkolku a přes Lhotu stejně jede. Dva vezme."),
                            say("me", "Thank you! Tell him the coffee at the gate is on me.", "Děkuju! Řekni mu, že kafe na vrátnici platím já.")
                        ]
                    },
                marek: {
                    log: L("Marek will pick up 2 people in his van.", "Marek nabere 2 lidi do své dodávky."),
                    minutes: 3, helped: true, back: true, set: { snowMarek: true },
                    dialogue: [
                        say("marek", "Marek, I'm just scraping my van.", "Marek, zrovna škrábu dodávku."),
                        say("me", "Marek, which way are you driving this morning?", "Marku, kudy dnes ráno jedeš?"),
                        say("marek", "To a job in your industrial zone. Through Horní Lhota. Why?", "Na zakázku do vaší průmyslové zóny. Přes Horní Lhotu. Proč?"),
                        say("me", "Some of my people are stuck at the bus stop there.", "Pár mých lidí tam trčí na zastávce."),
                        say("marek", "I have two free seats and winter tyres. Tell them to look for a white van with a lightning bolt on it.", "Mám dvě volná místa a zimní pneumatiky. Ať hledají bílou dodávku s bleskem.")
                    ]
                },
                hana: {
                    log: L("Mrs. Hana couldn't help, but wished you luck.", "Paní Hana pomoct nemohla, ale popřála vám hodně štěstí."),
                    minutes: 1, back: true,
                    dialogue: [
                        say("hana", "Good morning, dear! Have you seen how beautiful it is outside?", "Dobré ráno, zlatíčko! Viděl jste, jak je venku krásně?"),
                        say("me", "Beautiful and a disaster. I need transport for five people.", "Krásně a katastrofálně. Potřebuju dopravu pro pět lidí."),
                        say("hana", "I'm afraid I only have a sledge. But I'll keep my fingers crossed!", "Bohužel mám jen sáňky. Ale držím palce!")
                    ]
                }
            }
        }
    },
    evaluate(s) {
        const rides = snowRides(s);
        let rep, status, msg, success;
        if (s.flags.snow === "delay") {
            rep = -6; success = false; status = L("Start delayed", "Start posunut");
            msg = L("The line started two hours late. The whole day is behind (−6).", "Linka začala o dvě hodiny později. Celý den je ve skluzu (−6).");
        } else if (rides >= 5) {
            rep = 10; success = true; status = L("Everyone arrived", "Dorazili všichni");
            msg = L("Thanks to your contacts, all five arrived by 7:30. The team won't forget this (+10).", "Díky vašim kontaktům dorazilo všech pět do 7:30. Tohle tým nezapomene (+10).");
        } else if (rides >= 3) {
            rep = 3; success = true; status = L("Most arrived", "Většina dorazila");
            msg = L(`${rides} of 5 people arrived. The line runs a little slower (+3).`, `Dorazilo ${rides} z 5 lidí. Linka jede o něco pomaleji (+3).`);
        } else {
            rep = -8; success = false; status = L("Understaffed", "Málo lidí");
            msg = L("Too few people arrived. The line is running at half capacity (−8).", "Dorazilo příliš málo lidí. Linka jede na polovinu (−8).");
        }
        let extra = "";
        if (s.flags.snowVasil && s.flags.snow !== "delay") {
            if (s.flags.taxiApproved) { rep += 2; extra = tr(L(" HR approved the transport costs in advance (+2).", " Personální schválilo náklady na dopravu předem (+2).")); }
            else { rep -= 2; extra = tr(L(" Finance asks who approved Vasil's invoice (−2).", " Účtárna se ptá, kdo schválil Vasilovu fakturu (−2).")); }
        }
        if (s.flags.snow === "delay" && s.flags.delivery === "ok") s.flags.delivery = "late";
        return { success, rep, status, message: tr(msg) + extra };
    }
},

/* 10 — Weekly review with the director */
{
    type: "steps",
    day: 5,
    startTime: 14 * 60 + 30,
    deadline: 15 * 60,
    timeLimit: STEP_TIME,
    eyebrow: L("Friday afternoon", "Pátek odpoledne"),
    title: L("The weekly review", "Týdenní hodnocení"),
    intro: L("Plant director Ing. Nováková has invited you to her office.", "Ředitelka závodu Ing. Nováková si vás pozvala do kanceláře."),
    start: "report",
    steps: {
        report: {
            dialogue: [
                say("novakova", "Come in, sit down. So, your first week. How was it?", "Pojďte dál, posaďte se. Tak, váš první týden. Jaký byl?"),
                say("me", "Intense. Something unexpected every day.", "Náročný. Každý den něco nečekaného."),
                say("novakova", "That's production. I've read the shift logs. But I want to hear it from you.", "To je výroba. Četla jsem záznamy ze směn. Ale chci to slyšet od vás."),
                (s) => s.flags.pickup === "leave"
                    ? say("novakova", "And by the way, on Wednesday I waited for you for ten minutes.", "A mimochodem, ve středu jsem na vás čekala deset minut.")
                    : s.flags.pickup === "klara"
                        ? say("novakova", "And thank you for letting Klára know on Wednesday. That's how it should work.", "A děkuji, že jste ve středu dal vědět Kláře. Tak to má fungovat.")
                        : null,
                (s) => s.flags.hiddenDefect
                    ? say("novakova", "AutoWerk sent a complaint about scratched panels from Tuesday. I'd like to hear about that too.", "AutoWerk poslal reklamaci na poškrábané panely z úterka. O tom bych taky ráda slyšela.")
                    : null,
                (s) => s.flags.delivery === "ok"
                    ? say("novakova", "Mr. Becker called me personally. He's very grateful for the extra panels.", "Pan Becker mi volal osobně. Je za panely navíc moc vděčný.")
                    : null
            ],
            label: L("Report", "Hlášení"),
            title: L("How will you describe your week?", "Jak popíšete svůj týden?"),
            text: L("She has all the shift logs on her desk.", "Na stole má všechny záznamy ze směn."),
            options: [
                { text: L("Give an honest report, including the mistakes", "Podat upřímné hlášení včetně chyb"), log: L("Gave an honest report.", "Podali jste upřímné hlášení."), minutes: 10, set: { report: "honest" }, next: "proposal" },
                { text: L("Say everything went smoothly", "Říct, že vše proběhlo hladce"), log: L("Said the week went smoothly.", "Řekli jste, že týden proběhl hladce."), minutes: 3, set: { report: "fine" }, next: "proposal" },
                { text: L("Blame others for the problems", "Svést problémy na ostatní"), log: L("Blamed others for the problems.", "Svedli jste problémy na ostatní."), minutes: 5, set: { report: "blame" }, next: "proposal" }
            ]
        },
        proposal: {
            dialogue: [
                say("novakova", "Good. Last question: what would you change, so that next week is calmer?", "Dobře. Poslední otázka: co byste změnil, aby byl příští týden klidnější?")
            ],
            label: L("Improvement", "Zlepšení"),
            title: L("Your proposal", "Váš návrh"),
            text: L("A good manager brings one concrete idea, ideally based on this week.", "Dobrý vedoucí přinese jeden konkrétní nápad, nejlépe z tohoto týdne."),
            options: [
                { text: L("Offer Petr a permanent contract", "Nabídnout Petrovi stálou smlouvu"), condition: (s) => s.contacts.includes("petr"), log: L("Proposed hiring Petr permanently.", "Navrhli jste přijmout Petra natrvalo."), minutes: 5, set: { proposal: "petr" } },
                { text: L("Make Marek our on-call external electrician", "Domluvit Marka jako externího elektrikáře na zavolání"), condition: (s) => s.flags.breakdown === "marek", log: L("Proposed a contract with Marek as on-call electrician.", "Navrhli jste smlouvu s Markem jako elektrikářem na zavolání."), minutes: 5, set: { proposal: "marek" } },
                { text: L("Sign an emergency transport deal with Vasil", "Uzavřít s Vasilem dohodu o nouzové dopravě"), condition: (s) => s.flags.snowVasil, log: L("Proposed an emergency transport deal with Vasil.", "Navrhli jste dohodu o nouzové dopravě s Vasilem."), minutes: 5, set: { proposal: "vasil" } },
                { text: L("Cross-train operators as backups", "Křížově zaškolit operátory jako zástupce"), log: L("Proposed cross-training operators.", "Navrhli jste křížové zaškolení operátorů."), minutes: 5, set: { proposal: "crosstrain" } },
                { text: L("Clean up the spare parts records", "Dát do pořádku evidenci náhradních dílů"), condition: (s) => s.flags.quality === "fixed", log: L("Proposed a spare parts inventory check.", "Navrhli jste inventuru náhradních dílů."), minutes: 5, set: { proposal: "parts" } },
                { text: L("No proposal today", "Dnes žádný návrh"), log: L("Had no proposal.", "Neměli jste žádný návrh."), minutes: 0, set: { proposal: "none" } }
            ]
        }
    },
    evaluate(s) {
        const f = s.flags;
        const problems =
            (s.warnings > 0) +
            ["short", "agency", "wait"].includes(f.staffing) +
            (f.breakdown === "stop") +
            (f.quality === "ignore") +
            (f.swap === "ignore") +
            (f.pickup === "leave") +
            (f.delivery === "failed" || f.delivery === "late") +
            (f.snow === "delay");
        let rep = 0;
        const parts = [];
        if (f.report === "honest") {
            rep += problems > 0 ? 10 : 5;
            parts.push(problems > 0
                ? L("She appreciates that you named your own mistakes. \"That's rare,\" she says.", "Oceňuje, že jste pojmenovali vlastní chyby. „To je vzácné,“ říká.")
                : L("Your report is clear and accurate. A strong week.", "Vaše hlášení je jasné a přesné. Silný týden."));
        } else if (f.report === "fine") {
            if (f.hiddenDefect) { rep -= 20; parts.push(L("\"Smoothly? With a customer complaint on my desk?\" She knows you hid the defect.", "„Hladce? S reklamací zákazníka na stole?“ Ví, že jste vadu zatajili.")); }
            else if (problems > 0) { rep -= 10; parts.push(L("She reads you a few lines from the shift log. It didn't go smoothly, and she knows it.", "Přečte vám pár řádků ze záznamu směny. Hladce to nebylo a ona to ví.")); }
            else { rep += 3; parts.push(L("It really was a smooth week.", "Týden opravdu proběhl hladce.")); }
        } else {
            rep -= 10;
            parts.push(L("\"A manager who blames his people won't have people for long.\"", "„Vedoucí, který svaluje vinu na lidi, je brzy nebude mít.“"));
        }
        const proposals = {
            petr: [7, L("HR will offer Petr a permanent contract. The line gains an experienced operator.", "Personální nabídne Petrovi stálou smlouvu. Linka získá zkušeného operátora.")],
            marek: [6, L("A framework contract with Marek means no more waiting for the service company.", "Rámcová smlouva s Markem znamená konec čekání na servisní firmu.")],
            vasil: [6, L("An emergency transport deal with Vasil's drivers is approved. Snow won't stop the shift again.", "Dohoda o nouzové dopravě s Vasilovými řidiči je schválená. Sníh už směnu nezastaví.")],
            crosstrain: [5, L("Cross-training is approved as a pilot project.", "Křížové zaškolení je schváleno jako pilotní projekt.")],
            parts: [5, L("An inventory of spare parts: no more \"forgotten\" rails on shelf B4.", "Inventura náhradních dílů: už žádné „zapomenuté“ lišty v regálu B4.")],
            none: [-3, L("She expected at least one idea.", "Čekala aspoň jeden nápad.")]
        };
        const [pRep, pText] = proposals[f.proposal] || proposals.none;
        rep += pRep;
        parts.push(pText);
        return {
            success: rep > 0, rep,
            status: rep >= 10 ? L("Strong review", "Silné hodnocení") : rep > 0 ? L("Review passed", "Hodnocení v pořádku") : L("Trust damaged", "Důvěra narušena"),
            message: parts.map(tr).join(" ") + ` (${signed(rep)})`
        };
    }
}
];

const RANKS = [
    { min: 85, cls: "good", title: L("Rising star", "Vycházející hvězda"), text: L("The director recommends you for the leadership development programme. After one week!", "Ředitelka vás doporučuje do programu rozvoje vedoucích. Po jediném týdnu!") },
    { min: 65, cls: "good", title: L("Reliable manager", "Spolehlivý vedoucí"), text: L("You handled a hard first week. The team trusts you.", "Zvládli jste těžký první týden. Tým vám důvěřuje.") },
    { min: 45, cls: "warn", title: L("On probation", "Ve zkušební době"), text: L("Mixed results. Management will watch you closely next week.", "Smíšené výsledky. Vedení vás bude příští týden bedlivě sledovat.") },
    { min: 0, cls: "bad", title: L("Contract at risk", "Smlouva v ohrožení"), text: L("Too many poor decisions. HR has scheduled a meeting with you on Monday.", "Příliš mnoho špatných rozhodnutí. Personální si vás v pondělí zve na schůzku.") }
];
