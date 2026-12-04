// Škoda Training Academy (johtadro) inside Leader Hub. Game code from the original single page;
// the Leader Hub parts (login, saved progress, AI coach, language) are at the end of this file.
    const WRONG_SPEND_LIMIT = 100;
    const MIN_HEALTH_LIMIT = 60;
    const MIN_TEAM_LIMIT = 60;
    const MAX_WARNINGS = 6;

    function tr(obj, lang) {
      if (!obj) return "";
      if (typeof obj === "string") return obj;
      return obj[lang] || obj.en || obj.cz || "";
    }

    function clamp(v) {
      return Math.max(0, Math.min(100, v));
    }

    const UI_TEXT = {
      en: {
        title: "ŠKODA TRAINING ACADEMY — SUPERVISOR JOURNEY",
        sub: "12 field missions + 10 management simulations • Leadership onboarding",
        budget: "Leader Budget",
        wrong: "Wrong Spend (Max €100)",
        health: "Leader Health (Min 60%)",
        team: "Team Wellbeing (Min 60%)",
        warnings: "Warnings (Max 6)",
        saved: "Company Saved",
        logTitle: "Level Path, Warnings & Log",
        logSub: "Wrong spend > €100 OR Health/Team < 60% triggers AI training + Crash Exam and adds +1 Warning.",
        emptyLog: "Choose Step 1 to begin.",
        stepOf: (s) => "STEP " + s + " OF 10",
        levelOf: (n, t) => "LEVEL " + n + "/10 • " + t,
        themeLight: "Light Mode",
        themeDark: "Dark Mode",
        reset: "Reset",
        retryBtn: (n) => "Retry Level " + n,
        nextBtn: (n) => "Next Level " + n + " ->",
        allDone: "ALL 10 LEVELS COMPLETED!"
      },
      cz: {
        title: "ŠKODA TRAINING ACADEMY — CESTA SUPERVIZORA",
        sub: "Varovani stylu 42 (Max 6) • AI trening a zkouska na miru • Svetly a tmavy rezim",
        budget: "Rozpocet lidra",
        wrong: "Chybne vydaje (Max 100 €)",
        health: "Zdravi lidra (Min. 60 %)",
        team: "Pohoda tymu (Min. 60 %)",
        warnings: "Varovani (Max 6)",
        saved: "Usetreno pro firmu",
        logTitle: "Prubeh urovne, varovani a log",
        logSub: "Chybne vydaje > 100 € nebo zdravi/tym < 60 % spusti AI trening + Crash Exam a zapise +1 varovani.",
        emptyLog: "Vyberte krok 1 pro spusteni.",
        stepOf: (s) => "KROK " + s + " Z 10",
        levelOf: (n, t) => "UROVEN " + n + "/10 • " + t,
        themeLight: "Svetly rezim",
        themeDark: "Tmavy rezim",
        reset: "Reset",
        retryBtn: (n) => "Opakovat uroven " + n,
        nextBtn: (n) => "Dalsi uroven " + n + " ->",
        allDone: "VSSECH 10 UROVNI DOKONCENO!"
      },
      ar: {
        title: "ŠKODA TRAINING ACADEMY — رحلة المشرف الجديد",
        sub: "تحذيرات نظام 42 (حد أقصى ٦) • تدريب واختبار مخصص بالذكاء الاصطناعي • وضع نهاري وليلي",
        budget: "ميزانية القائد",
        wrong: "الصرف الغلط (حد أقصى ١٠٠ €)",
        health: "صحة القائد (حد أدنى ٦٠٪)",
        team: "صحة الفريق (حد أدنى ٦٠٪)",
        warnings: "التحذيرات (حد أقصى ٦)",
        saved: "وفّرت للشركة",
        logTitle: "مسار المستوى وسجل التحذيرات والخطوات",
        logSub: "صرف غلط > ١٠٠ € أو صحة/فريق < ٦٠٪ يوقف اللعب ويدخلك تدريب واختبار AI ويسجل +١ تحذير.",
        emptyLog: "اختر الخطوة رقم ١ لبدء المستوى.",
        stepOf: (s) => "الخطوة " + s + " من ١٠",
        levelOf: (n, t) => "المستوى " + n + "/١٠ • " + t,
        themeLight: "الوضع النهاري",
        themeDark: "الوضع الليلي",
        reset: "إعادة",
        retryBtn: (n) => "إعادة المستوى " + n,
        nextBtn: (n) => "المستوى التالي " + n + " ←",
        allDone: "اكتملت جميع المستويات الـ ١٠!"
      }
    };

    const SKILL_BANK = {
      cost_discipline: {
        title: { en: "Budget & Cost Discipline", cz: "Rozpočtová a nákladová disciplína", ar: "ضبط الميزانية وتجنب الهدر" },
        lesson: {
          en: "Avoidable wrong spend—such as last-minute taxis, rush fees, rework, or unverified shortcuts—erodes budget. Early prep and root-cause checks protect both cash and operations.",
          cz: "Zbytečné chybné výdaje – například taxi na poslední chvíli, expresní příplatky nebo opravy – snižují rozpočet. Včasná příprava a ověření chrání peníze i provoz.",
          ar: "الصرف الغلط اللي يمكن تفاديه — زي التاكسي المتأخر أو الشحن المستعجل أو إعادة الشغل — بيضرب الميزانية. التحضير المبكر وفحص السبب بيحفظوا الفلوس والتشغيل."
        },
        q1: {
          q: {
            en: "1) Your wrong spending exceeded €100 due to rushed/reactive choices. What prevents this next?",
            cz: "1) Vaše chybné výdaje přesáhly 100 € kvůli ukvapeným rozhodnutím. Co tomu příště zabrání?",
            ar: "١) صرفك الغلط عدّى ١٠٠ € بسبب قرارات متسرعة. إيه اللي يمنع ده المرة الجاية؟"
          },
          opts: {
            en: ["Prepare ahead, verify facts/rules before spending, and use planned routines instead of rush fixes", "Keep spending under time pressure without checking options", "Ignore cost impacts until budget runs out"],
            cz: ["Připravit se předem, ověřit fakta a pravidla před výdajem a využívat plánované postupy místo drahých zkratek", "Utrácet pod tlakem bez ověření možností", "Ignorovat dopad nákladů až do vyčerpání rozpočtu"],
            ar: ["التحضير بدري ومراجعة الحقائق والقواعد قبل الصرف واستخدام مسارات مخططة بدل الحلول المستعجلة", "الصرف تحت ضغط الوقت من غير مقارنة البدائل", "تجاهل أثر التكلفة لحد ما الميزانية تخلص"]
          },
          correct: 0
        },
        q2: {
          q: {
            en: "2) Which decision reflects smart owner-like cost management?",
            cz: "2) Které rozhodnutí odpovídá chytrému řízení nákladů v duchu vlastníka?",
            ar: "٢) أي قرار يعبر عن إدارة ذكية للتكلفة بعقلية المالك؟"
          },
          opts: {
            en: ["A small timely preventive check or standard order that avoids large rework, rush fees, or stoppages", "Skipping a small check and paying a big penalty later", "Spending extra without checking if the team or process actually needs it"],
            cz: ["Včasný drobný preventivní zásah nebo běžná objednávka, která zabrání velké opravě, expresu či odstávce", "Přeskočit drobnou kontrolu a zaplatit velkou ztrátu později", "Utrácet navíc bez ověření skutečné potřeby"],
            ar: ["إجراء وقائي بسيط في وقته أو طلب عادي يمنع إعادة شغل أو غرامات أو توقفات كبيرة", "تأجيل فحص بسيط ودفع خسارة كبيرة بعدين", "صرف فلوس زيادة من غير التأكد من الاحتياج الحقيقي"]
          },
          correct: 0
        }
      },
      sleep_recovery: {
        title: { en: "Sleep & Personal Recovery", cz: "Spánek a regenerace sil", ar: "النوم واستعادة الطاقة" },
        lesson: {
          en: "Without restorative sleep and offline recovery, a leader's focus drops, errors rise, and stress spills onto the team.",
          cz: "Bez kvalitního spánku a odpočinku klesá soustředění, roste chybovost a napětí se přenáší na tým.",
          ar: "من غير نوم كافٍ وفصل حقيقي، تركيز القائد بيقل وأخطاؤه بتزيد والتوتر بينتقل للفريق."
        },
        q1: {
          q: {
            en: "1) You stayed up late before a shift and feel drained. What is the healthiest next step?",
            cz: "1) Zůstal jste dlouho vzhůru před směnou a cítíte vyčerpání. Jaký je nejzdravější další krok?",
            ar: "١) سهرت متأخر قبل الوردية وحاسس بإرهاق شديد. إيه التصرف الأصح لصحتك وللفريق؟"
          },
          opts: {
            en: ["Reset your sleep schedule, hydrate, and pace priorities calmly instead of frantic overwork", "Skip rest and push nonstop with zero recovery", "Blame the team for feeling tired"],
            cz: ["Nastavit spánkový režim, pít vodu a v klidu řídit priority místo zběsilého přepínání", "Vynechat odpočinek a jet bez přestávky", "Svést únavu na tým"],
            ar: ["تظبط نومك وتشرب مياه وتدير الأولويات بهدوء بدل الضغط العشوائي", "تتجاهل الراحة وتضغط نفسك بلا توقف", "تحمّل الفريق نتيجة إرهاقك"]
          },
          correct: 0
        },
        q2: {
          q: {
            en: "2) How does a Manager's Summer Restart protect leader health?",
            cz: "2) Jak chrání zdraví lídra Manažerský letní restart?",
            ar: "٢) إزاي ريستارت المدير الصيفي يحمي صحة القائد؟"
          },
          opts: {
            en: ["Booking 1 day or 2 half-days in advance, naming a deputy, going offline, and reflecting on energy drains", "Answering Teams every 5 minutes during your day off", "Waiting until complete burnout before pausing"],
            cz: ["Rezervovat 1 den nebo 2 půldny předem, určit zástupce, jít offline a zreflektovat vyčerpání", "Odpovídat na Teams každých 5 minut i ve volnu", "Čekat až na úplné vyhoření"],
            ar: ["حجز يوم أو نصفي يوم مسبقاً، تعيين بديل، الفصل عن الرسائل، ومراجعة أسباب استنزاف الطاقة", "الرد على Teams كل ٥ دقايق أثناء الإجازة", "الانتظار حتى الوصول للاحتراق الوظيفي"]
          },
          correct: 0
        }
      },
      conflict_psych_safety: {
        title: { en: "Conflict Resolution & Psychological Safety", cz: "Řešení konfliktů a psychologické bezpečí", ar: "حل النزاعات والأمان النفسي" },
        lesson: {
          en: "Public blame, waiting on tension, or harsh monologues hurt team wellbeing and trust. Calm fact-based talks and fair rules restore cooperation.",
          cz: "Veřejné obviňování, odkládání napětí nebo tvrdé monology poškozují pohodu týmu. Klidný věcný rozhovor a jasná pravidla obnoví spolupráci.",
          ar: "الإحراج العلني أو تجاهل التوتر أو الأوامر الحادة بتكسر صحة الفريق النفسية. الحوار الهادئ المبني على الحقائق والقواعد العادلة بيرجع التعاون."
        },
        q1: {
          q: {
            en: "1) Two team members have friction affecting cooperation. How do you protect team wellbeing?",
            cz: "1) Mezi dvěma členy týmu je napětí ovlivňující spolupráci. Jak ochráníte pohodu týmu?",
            ar: "١) في خلاف بين فردين مأثر على تعاون الفريق. إزاي تحافظ على صحة وروح الفريق؟"
          },
          opts: {
            en: ["Hold a calm, impartial talk focused on facts, rules, and restoring cooperation—not picking a winner", "Take a side loudly in front of the whole line", "Ignore it and hope tension disappears on its own"],
            cz: ["Vést klidný, nestranný rozhovor o faktech a pravidlech s cílem obnovit spolupráci, ne určit vítěze", "Postavit se hlasitě na jednu stranu před celou linkou", "Ignorovat to a doufat, že napětí zmizí samo"],
            ar: ["إدارة حوار هادئ ومحايد يركز على الحقائق والقواعد لاستعادة التعاون لا إعلان منتصر", "الانحياز بصوت عالي قدام الخط كله", "تجاهل الأمر وأمل أن يزول التوتر وحده"]
          },
          correct: 0
        },
        q2: {
          q: {
            en: "2) How can a Team Manual prevent everyday team misunderstandings?",
            cz: "2) Jak může Týmový manuál předcházet běžným nedorozuměním v týmu?",
            ar: "٢) إزاي دليل الفريق (Team Manual) يمنع سوء الفهم اليومي بين الأعضاء؟"
          },
          opts: {
            en: ["By making work rhythms, communication channels, and feedback preferences visible with mutual respect", "By forcing everyone into one rigid personality mold", "By using it to punish people who work differently"],
            cz: ["Zviditelněním pracovních rytmů, komunikačních kanálů a preferencí zpětné vazby s respektem", "Snahou vnutit všem jeden strnulý styl chování", "Využitím manuálu k trestání odlišných stylů"],
            ar: ["بإظهار أسلوب العمل وقنوات التواصل وتفضيلات الفيدباك باحترام متبادل", "بإجبار الكل على قالب واحد جامد", "باستخدامه لمعاقبة أصحاب الأساليب المختلفة"]
          },
          correct: 0
        }
      },
      workload_pace_safety: {
        title: { en: "Workload Balance, Breaks & Safety Care", cz: "Vyvážení zátěže, přestávky a péče o bezpečnost", ar: "توازن الحمل والراحة والسلامة" },
        lesson: {
          en: "Skipping breaks, ignoring ergonomics/PPE, or pushing nonstop drains both leader health and team wellbeing while creating avoidable errors.",
          cz: "Vynechávání přestávek, ignorování ergonomie/OOPP nebo bezhlavý tlak vyčerpává zdraví lídra i pohodu týmu a zvyšuje chybovost.",
          ar: "إلغاء الراحات أو تجاهل الإرجونوميكس ومهمات الأمان أو الضغط المستمر بيستنزف صحة القائد والفريق ويزود الأخطاء."
        },
        q1: {
          q: {
            en: "1) A backlog tempts skipping mandatory breaks or ignoring early strain. What should you do?",
            cz: "1) Skluz svádí k vynechání přestávek nebo ignorování únavy. Co uděláte?",
            ar: "١) تأخر الشغل بيغريك تلغي الراحات الإلزامية أو تتجاهل إجهاد عامل. هتعمل إيه؟"
          },
          opts: {
            en: ["Protect mandatory breaks, rotate tasks safely, and align realistic priorities", "Push everyone past break limits until exhaustion", "Tell the team to ignore discomfort and keep running"],
            cz: ["Dodržet povinné přestávky, bezpečně prostřídat úkoly a sladit realistické priority", "Tlačit všechny přes limity přestávek až do vyčerpání", "Říct týmu, ať potíže ignoruje a jede dál"],
            ar: ["الحفاظ على الراحات الإلزامية وتبديل المهام بأمان وتحديد أولويات واقعية", "الضغط على الكل بعد حدود الراحة حتى الإنهاك", "مطالبة الفريق بتجاهل الإجهاد والاستمرار"]
          },
          correct: 0
        },
        q2: {
          q: {
            en: "2) What happens during the first 2-3 days after a Company-Wide Holiday shutdown?",
            cz: "2) Co platí pro první 2–3 dny po návratu z hromadné dovolené?",
            ar: "٢) إيه القاعدة في أول يومين أو تلاتة بعد العودة من الإجازة الجماعية؟"
          },
          opts: {
            en: ["Allow a calm, safe operational ramp-up and avoid heavy strategic meeting marathons", "Pack back-to-back strategy marathons on Day 1 morning", "Ignore new incidents that happened during the shutdown"],
            cz: ["Ponechat prostor pro bezpečný náběh provozu a vyhnout se náročným strategickým poradám", "Naplánovat maraton těžkých porad hned první den ráno", "Ignorovat nové incidenty z doby odstávky"],
            ar: ["إتاحة تشغيل تدريجي آمن وتجنب الاجتماعات الاستراتيجية التقيلة", "جدولة اجتماعات مطولة وثقيلة صباح أول يوم", "تجاهل البلاغات والمشاكل اللي ظهرت أثناء التوقف"]
          },
          correct: 0
        }
      },
      delegation_recognition: {
        title: { en: "Empowerment, Delegation & Recognition", cz: "Zmocnění, delegování a uznání", ar: "التمكين والتفويض والتقدير" },
        lesson: {
          en: "Micromanaging everything or withholding recognition drains your energy and lowers team morale. Clear delegation and specific appreciation build strong teams.",
          cz: "Mikromanagement všeho nebo chybějící uznání bere energii lídrovi a snižuje motivaci týmu. Jasné delegování a konkrétní poděkování tým posílí.",
          ar: "التحكم في كل تفصيلة أو غياب التقدير بيستهلك طاقتك ويضعف معنويات الفريق. التفويض الواضح والشكر المحدد بيقوّوا الفريق."
        },
        q1: {
          q: {
            en: "1) You are stretched thin doing every minor task yourself. How do you relieve the pressure?",
            cz: "1) Jste přetížený, protože děláte každý drobný úkol sám. Jak snížíte tlak?",
            ar: "١) حاسس بضغط شديد لأنك بتعمل كل مهمة صغيرة بنفسك. إزاي تخفف الضغط؟"
          },
          opts: {
            en: ["Delegate clear routine/deputy tasks within set boundaries and trust capable team members", "Hold onto every task and blame the team for being slow", "Disappear without a deputy or handover note"],
            cz: ["Delegovat jasné úkoly v nastavených hranicích a důvěřovat schopným členům týmu", "Držet si vše pro sebe a obviňovat tým z pomalosti", "Odejít bez zástupce i bez předání"],
            ar: ["تفويض مهام واضحة ضمن حدود محددة ومنح الثقة للأعضاء المؤهلين", "الاحتفاظ بكل شيء لنفسك ولوم الفريق على البطء", "المغادرة دون بديل أو ملاحظات تسليم"]
          },
          correct: 0
        },
        q2: {
          q: {
            en: "2) How do you make year-end or team recognition meaningful?",
            cz: "2) Jak udělat ocenění týmu skutečně smysluplné?",
            ar: "٢) إزاي تخلي تقدير الفريق والشكر له أثر حقيقي وصادق؟"
          },
          opts: {
            en: ["Share one specific example of each person's contribution or reliability", "Give only a rushed, generic 'thanks all' while distracted", "Turn the celebration into a list of complaints"],
            cz: ["Uvést konkrétní příklad přínosu nebo spolehlivosti každého člověka", "Říct jen rychlé obecné ‚díky všem‘ bez pozornosti", "Proměnit setkání v soupis výtek"],
            ar: ["ذكر مثال محدد لإسهام أو التزام كل فرد بالاسم", "الاكتفاء بشكر عام سريع دون انتباه", "تحويل اللقاء إلى قائمة شكاوى وانتقادات"]
          },
          correct: 0
        }
      }
    };

    function makeLevel(num, topic, defaultSkillKey, startId, specs) {
      const nodes = {};
      specs.forEach((sp, i) => {
        const stepNum = i + 1;
        const nextA = i < specs.length - 1 ? startId + "_s" + (stepNum + 1) + "_a" : null;
        const nextB = i < specs.length - 1 ? startId + "_s" + (stepNum + 1) + "_b" : null;
        const nextC = i < specs.length - 1 ? startId + "_s" + (stepNum + 1) + "_c" : null;
        const ids = i === 0 ? [startId] : [
          startId + "_s" + stepNum + "_a",
          startId + "_s" + stepNum + "_b",
          startId + "_s" + stepNum + "_c"
        ];
        ids.forEach((nid) => {
          nodes[nid] = {
            stepNum,
            title: sp.title,
            story: sp.story,
            options: [
              { ...sp.optA, next: nextA },
              { ...sp.optB, next: nextB },
              { ...sp.optC, next: nextC }
            ]
          };
        });
      });
      return { num, topic, defaultSkillKey, startNode: startId, nodes };
    }

    function buildStandardTenSteps(prefix, domainSkills, costStart) {
      const titles = [
        ["Core Situation #1", "Klíčová situace #1", "موقف أساسي #١"],
        ["Priority & Clarity #2", "Priority a jasnost #2", "الأولويات والوضوح #٢"],
        ["Team Check #3", "Kontrola týmu #3", "متابعة الفريق #٣"],
        ["Process Alignment #4", "Sladění procesu #4", "تنسيق الإجراء #٤"],
        ["Handover & Support #5", "Předání a podpora #5", "التسليم والدعم #٥"],
        ["Mid-Cycle Reset #6", "Reset v polovině #6", "مراجعة منتصف الدورة #٦"],
        ["Feedback & Trust #7", "Zpětná vazba a důvěra #7", "الفيدباك والثقة #٧"],
        ["Risk & Load Check #8", "Rizika a zátěž #8", "فحص المخاطر والضغط #٨"],
        ["Closure & Follow-Up #9", "Uzavření a návaznost #9", "الإغلاق والمتابعة #٩"],
        ["Evening Recovery #10", "Večerní regenerace #10", "استعادة الطاقة مساءً #١٠"]
      ];
      const stories = [
        ["A practical leadership situation unfolds on the shift.", "Na směně nastává praktická vedoucí situace.", "يظهر موقف قيادي عملي أثناء الوردية."],
        ["Competing pressures test how you protect people and flow.", "Protichůdné tlaky prověří péči o lidi i plynulost.", "ضغوط متقاطعة تختبر حفاظك على الفريق وسير العمل."],
        ["Team members look to you for calm direction and fairness.", "Tým očekává klidné vedení a férový přístup.", "الفريق ينتظر منك توجيهاً هادئاً وعدالة."],
        ["A rule or standard needs clear execution without friction.", "Pravidlo potřebuje jasné provedení bez zbytečného tření.", "إجراء العمل يحتاج تنفيذاً واضحاً دون احتكاك."],
        ["Coordination with colleagues or deputies shapes the next step.", "Spolupráce s kolegy či zástupcem určuje další krok.", "التنسيق مع الزملاء أو البديل يحدد الخطوة التالية."],
        ["Energy and focus need a smart check before continuing.", "Energie a soustředění potřebují včasnou kontrolu.", "الطاقة والتركيز يحتاجان فحصاً قبل الاستكمال."],
        ["Open communication prevents misunderstandings from growing.", "Otevřená komunikace brání růstu nedorozumění.", "التواصل الواضح يمنع تراكم سوء الفهم."],
        ["Hidden strain or shortcuts can hurt wellbeing if ignored.", "Skrytá zátěž nebo zkratky mohou poškodit pohodu.", "الضغط الخفي أو التسرع قد يضر بصحة الفريق."],
        ["Closing cleanly keeps accountability and momentum strong.", "Čisté uzavření udržuje odpovědnost i tah vpřed.", "الختام المنظم يحافظ على المسؤولية والاستمرارية."],
        ["Ending the day calmly prepares you to repeat the cycle well.", "Klidné zakončení dne vás připraví na další cyklus.", "إنهاء اليوم بهدوء يجهزك لتكرار الدورة بنجاح."]
      ];
      const labelsA = [
        ["Take a structured, supportive step with clear facts", "Zvolit strukturovaný a podpůrný krok dle faktů", "اتخاذ خطوة منظمة وداعمة بناءً على الحقائق"],
        ["Align priorities calmly & protect team capacity", "Sladit priority v klidu a chránit kapacitu týmu", "تنسيق الأولويات بهدوء وحماية طاقة الفريق"],
        ["Listen actively, clarify expectations & back the crew", "Aktivní naslouchání, jasná očekávání a podpora týmu", "الاستماع الفعال وتوضيح التوقعات ودعم الفريق"],
        ["Follow approved rules & keep steps practical", "Dodržet schválená pravidla a jednoduchý postup", "الالتزام بالقواعد المعتمدة وتبسيط الخطوات"],
        ["Confirm clear ownership, deputy & next check", "Potvrdit odpovědnost, zástupce a další kontrolu", "تأكيد المسؤولية والبديل وموعد المتابعة"],
        ["Take a brief reset, hydrate & refocus on essentials", "Krátký reset, napít se a soustředit na podstatné", "أخذ راحة قصيرة وشرب المياه والتركيز على الأهم"],
        ["Give constructive feedback & build mutual trust", "Dát konstruktivní zpětnou vazbu a budovat důvěru", "تقديم فيدباك بنّاء وبناء الثقة المتبادلة"],
        ["Address strain early & keep safe pace", "Řešit zátěž včas a udržet bezpečné tempo", "معالجة الضغط مبكراً والحفاظ على وتيرة آمنة"],
        ["Summarize actions clearly & follow up on time", "Jasně shrnout kroky a včas zkontrolovat plnění", "تلخيص الخطوات بوضوح والمتابعة في الموعد"],
        ["Disconnect from work & get restorative sleep", "Odpojit se od práce a kvalitně se vyspat", "الفصل عن العمل والحصول على نوم مريح"]
      ];
      const labelsB = [
        ["Coordinate a lean check before acting", "Domluvit rychlé ověření před dalším krokem", "تنسيق تحقق سريع قبل التنفيذ"],
        ["Keep focus on top 2 team priorities", "Soustředit se na 2 hlavní priority týmu", "التركيز على أهم أولويتين للفريق"],
        ["Check in briefly & ask what helps most", "Krátce se doptat a zjistit, co nejvíce pomůže", "السؤال بإيجاز عما يساعد الفريق أكثر"],
        ["Clarify the exact standard with the team", "Vyjasnit přesný standard společně s týmem", "توضيح المعيار الدقيق مع الفريق"],
        ["Share concise update with relevant contact", "Předat stručnou informaci příslušnému kontaktu", "مشاركة تحديث مختصر مع الجهة المعنية"],
        ["Pace workload steadily through the afternoon", "Rozložit zátěž rovnoměrně na zbytek směny", "توزيع الجهد بتوازن لباقي الوردية"],
        ["Encourage open dialogue & shared ownership", "Podpořit otevřený dialog a společnou odpovědnost", "تشجيع الحوار المفتوح والمسؤولية المشتركة"],
        ["Adjust task rotation to ease pressure", "Upravit střídání úkolů pro snížení tlaku", "تعديل تبديل المهام لتخفيف الضغط"],
        ["Log key takeaways for the next handover", "Zapsat klíčové poznatky pro další předání", "تسجيل أبرز الملاحظات للتسليم التالي"],
        ["Unwind with a calm routine before bed", "Uvolnit se klidnou večerní rutinou před spaním", "الاسترخاء بروتين هادئ قبل النوم"]
      ];
      const labelsC = [
        ["React hastily & ignore team/health signals", "Jednat ukvapeně a ignorovat signály zdraví/týmu", "التصرف بتسرع وتجاهل إشارات الصحة والفريق"],
        ["Push rigid pressure & overload the crew", "Tlačit tvrdým tlakem a přetížit tým", "الضغط القاسي وتحميل الفريق فوق طاقته"],
        ["Dismiss concerns & create friction", "Odmítnout obavy a vyvolat napětí", "تجاهل المخاوف وإثارة التوتر"],
        ["Take an unverified shortcut under stress", "Vzít neověřenou zkratku pod tlakem", "أخذ اختصار غير مراجع تحت الضغط"],
        ["Leave unclear handover & no backup", "Nechat nejasné předání a bez zástupce", "ترك تسليم غير واضح دون بديل"],
        ["Skip rest & push nonstop until exhausted", "Vynechat odpočinek a jet až do vyčerpání", "تجاهل الراحة والاستمرار حتى الإرهاق"],
        ["Blame others or keep tension unspoken", "Svést vinu na druhé nebo nechat napětí růst", "إلقاء اللوم أو ترك التوتر يتراكم"],
        ["Ignore early strain & risk burnout/errors", "Ignorovat únavu a riskovat chyby či vyhoření", "تجاهل الإجهاد المبكر ومخاطرة الأخطاء"],
        ["Drop follow-up & leave loose ends", "Vynechat kontrolu a nechat věci nedořešené", "إهمال المتابعة وترك الأمور معلقة"],
        ["Stay stressed late & lose sleep", "Zůstat dlouho ve stresu a ztratit spánek", "البقاء في توتر متأخر وفقدان النوم"]
      ];

      return titles.map((t, idx) => {
        const c = costStart + idx * 5;
        const sk = domainSkills[idx % domainSkills.length];
        return {
          title: { en: prefix + " — " + t[0], cz: prefix + " — " + t[1], ar: prefix + " — " + t[2] },
          story: { en: stories[idx][0], cz: stories[idx][1], ar: stories[idx][2] },
          optA: { label: { en: labelsA[idx][0], cz: labelsA[idx][1], ar: labelsA[idx][2] }, hint: "€0 | +4 Health | +8 Team", budgetDelta: 0, saved: 70, smartSpend: 0, wrongSpend: 0, healthDelta: 4, teamDelta: 8, skillKey: sk },
          optB: { label: { en: labelsB[idx][0], cz: labelsB[idx][1], ar: labelsB[idx][2] }, hint: "-€5 | +3 Health | +6 Team", budgetDelta: -5, saved: 50, smartSpend: 5, wrongSpend: 0, healthDelta: 3, teamDelta: 6, skillKey: sk },
          optC: { label: { en: labelsC[idx][0], cz: labelsC[idx][1], ar: labelsC[idx][2] }, hint: "-€" + c + " | -9 Health | -14 Team", budgetDelta: -c, saved: 0, smartSpend: 0, wrongSpend: c, healthDelta: -9, teamDelta: -14, skillKey: sk }
        };
      });
    }

    const LEVELS = [
      makeLevel(1,
        { en: "Transition into Leadership Role", cz: "Přechod do nové role", ar: "الانتقال لدور قيادي جديد" },
        "sleep_recovery",
        "l1_s1", [
        {
          title: { en: "22:30 — Night Before Day 1", cz: "22:30 — Večer před prvním dnem", ar: "٢٢:٣٠ — ليلة قبل أول يوم" },
          story: { en: "22:30 before your first shift. Alarm is set for 05:00.", cz: "22:30 před první směnou. Budík je na 05:00.", ar: "الساعة ٢٢:٣٠ ليلة أول يوم. المنبه على ٠٥:٠٠." },
          optA: { label: { en: "Sleep by 22:45 & finish prep calmly tomorrow", cz: "Jít spát ve 22:45 a doladit ráno", ar: "تنام ٢٢:٤٥ وتكمل التحضير الصبح" }, hint: "€0 | +10 Health | +2 Team", budgetDelta: 0, saved: 25, smartSpend: 0, wrongSpend: 0, healthDelta: 10, teamDelta: 2, skillKey: "sleep_recovery" },
          optB: { label: { en: "Pack bag & lunch now, sleep at 23:15", cz: "Připravit tašku a oběd, spát ve 23:15", ar: "تجهز شنطتك وغداك وتنام ٢٣:١٥" }, hint: "-€6 | +8 Health | +4 Team", budgetDelta: -6, saved: 30, smartSpend: 6, wrongSpend: 0, healthDelta: 8, teamDelta: 4, skillKey: "sleep_recovery" },
          optC: { label: { en: "Stay up until 01:30 reading every rule", cz: "Zůstat vzhůru do 01:30 nad pravidly", ar: "تسهر لحد ٠١:٣٠ تراجع القواعد" }, hint: "€0 | -18 Health | -6 Team", budgetDelta: 0, saved: 0, smartSpend: 0, wrongSpend: 0, healthDelta: -18, teamDelta: -6, skillKey: "sleep_recovery" }
        },
        {
          title: { en: "Morning Wake-Up & Commute", cz: "Ranní vstávání a cesta", ar: "الاستيقاظ والمواصلات" },
          story: { en: "Morning arrives. How do you commute to work?", cz: "Je ráno. Jak pojedete do práce?", ar: "جه الصبح. هتروح الشغل إزاي؟" },
          optA: { label: { en: "Take scheduled public bus/train on time", cz: "Jet včas plánovaným busem/vlakem", ar: "تركب الباص/القطار في ميعاده" }, hint: "-€3 | +5 Health | +3 Team", budgetDelta: -3, saved: 20, smartSpend: 3, wrongSpend: 0, healthDelta: 5, teamDelta: 3, skillKey: "sleep_recovery" },
          optB: { label: { en: "Take a taxi after oversleeping", cz: "Vzít taxi po zaspání", ar: "تاخد تاكسي بعد ما صحيت متأخر" }, hint: "-€35 | -6 Health | +1 Team", budgetDelta: -35, saved: 0, smartSpend: 0, wrongSpend: 35, healthDelta: -6, teamDelta: 1, skillKey: "cost_discipline" },
          optC: { label: { en: "Arrive late without breakfast & rush", cz: "Přijít pozdě bez snídaně a spěchat", ar: "توصل متأخر من غير فطار وتندفع" }, hint: "-€10 | -14 Health | -12 Team", budgetDelta: -10, saved: 0, smartSpend: 0, wrongSpend: 10, healthDelta: -14, teamDelta: -12, skillKey: "workload_pace_safety" }
        },
        ...buildStandardTenSteps("Day 1", ["workload_pace_safety", "conflict_psych_safety", "delegation_recognition", "sleep_recovery"], 25).slice(2)
      ]),
      makeLevel(2, { en: "HR & Vacation (eAbsence / KOVO)", cz: "HR a dovolená (eNepřítomnost / KOVO)", ar: "الإجازات و eAbsence ونقابة KOVO" }, "workload_pace_safety", "l2_s1", buildStandardTenSteps("Leave & Restart", ["workload_pace_safety", "sleep_recovery", "conflict_psych_safety"], 25)),
      makeLevel(3, { en: "New Hire & SAP SuccessFactors", cz: "Nábor a SAP SuccessFactors", ar: "التعيين الجديد و SAP SuccessFactors" }, "delegation_recognition", "l3_s1", buildStandardTenSteps("New Hire", ["delegation_recognition", "conflict_psych_safety", "workload_pace_safety"], 25)),
      makeLevel(4, { en: "Problem & Conflict Resolution", cz: "Řešení problémů a konfliktů", ar: "حل المشاكل والنزاعات" }, "conflict_psych_safety", "l4_s1", buildStandardTenSteps("Conflict & Flow", ["conflict_psych_safety", "workload_pace_safety", "delegation_recognition"], 25)),
      makeLevel(5, { en: "Culture & Human Touch", cz: "Kultura a Human Touch", ar: "الثقافة و Human Touch" }, "conflict_psych_safety", "l5_s1", buildStandardTenSteps("Human Touch", ["conflict_psych_safety", "delegation_recognition", "workload_pace_safety"], 25)),
      makeLevel(6, { en: "Workshops & Team Rituals", cz: "Workshopy a týmové rituály", ar: "ورش العمل وطقوس الفريق" }, "delegation_recognition", "l6_s1", buildStandardTenSteps("Team Rituals", ["delegation_recognition", "conflict_psych_safety", "sleep_recovery"], 25)),
      makeLevel(7, { en: "Development & Career Path (SE/1)", cz: "Rozvoj a kariérní cesta (SE/1)", ar: "التطوير والمسار الإداري (SE/1)" }, "delegation_recognition", "l7_s1", buildStandardTenSteps("Career Path", ["delegation_recognition", "workload_pace_safety", "conflict_psych_safety"], 25)),
      makeLevel(8, { en: "Digital, AI & Power Platform", cz: "Digital, AI a Power Platform", ar: "الرقمنة والذكاء الاصطناعي و Power Platform" }, "workload_pace_safety", "l8_s1", buildStandardTenSteps("Digital & AI", ["workload_pace_safety", "sleep_recovery", "conflict_psych_safety"], 25)),
      makeLevel(9, { en: "Budget & Acting as an Owner", cz: "Rozpočet a podnikatelské jednání", ar: "الميزانية وعقلية المالك" }, "cost_discipline", "l9_s1", buildStandardTenSteps("Owner & Budget", ["cost_discipline", "workload_pace_safety", "delegation_recognition"], 35)),
      makeLevel(10, { en: "Legal, Safety & Integrity (K.O.)", cz: "Právo, bezpečnost a integrita (K.O.)", ar: "القانون والسلامة والنزاهة (K.O.)" }, "workload_pace_safety", "l10_s1", buildStandardTenSteps("Safety & Law", ["workload_pace_safety", "conflict_psych_safety", "sleep_recovery"], 30))
    ];

    function createLevelRuntime(lvlIdx) {
      return {
        nodeId: LEVELS[lvlIdx].startNode,
        stepsTaken: [],
        levelSaved: 0,
        levelSmart: 0,
        levelWrong: 0,
        completed: false,
        busted: false,
        aiEvaluation: ""
      };
    }

    const state = {
      lang: "en",
      showArabic: true,
      theme: "dark",
      currentLevelIdx: 0,
      budget: 1200,
      totalSaved: 0,
      totalSmart: 0,
      totalWrong: 0,
      wrongSinceLastWarning: 0,
      health: 80,
      team: 80,
      warnings: 0,
      warningLog: [],
      activeExam: null,
      runtimes: LEVELS.map((_, i) => createLevelRuntime(i))
    };

    function setLang(l) {
      if (l === "ar" && !state.showArabic) return;
      state.lang = l;
      render();
    }

    function toggleArabic() {
      state.showArabic = !state.showArabic;
      if (!state.showArabic && state.lang === "ar") state.lang = "en";
      render();
    }

    function toggleTheme() {
      state.theme = state.theme === "dark" ? "light" : "dark";
      document.body.setAttribute("data-theme", state.theme);
      render();
    }

    function detectWeakSkillKey(lvl, rt, lastOpt) {
      if (state.wrongSinceLastWarning > WRONG_SPEND_LIMIT && lastOpt && lastOpt.wrongSpend > 0) {
        return lastOpt.skillKey || "cost_discipline";
      }
      if (state.health < MIN_HEALTH_LIMIT && lastOpt && lastOpt.healthDelta < 0) {
        return lastOpt.skillKey || lvl.defaultSkillKey;
      }
      if (state.team < MIN_TEAM_LIMIT && lastOpt && lastOpt.teamDelta < 0) {
        return lastOpt.skillKey || "conflict_psych_safety";
      }
      if (state.wrongSinceLastWarning > WRONG_SPEND_LIMIT) {
        return "cost_discipline";
      }
      const recentBad = rt.stepsTaken.slice().reverse().find(s => s.healthDelta < 0 || s.teamDelta < 0 || s.wrongSpend > 0);
      return (recentBad && recentBad.skillKey) || lvl.defaultSkillKey || "sleep_recovery";
    }

    function buildCustomTrainingAndExam(lvl, rt, skillKey) {
      const l = state.lang;
      const bank = SKILL_BANK[skillKey] || SKILL_BANK.cost_discipline;
      const skillName = tr(bank.title, l);

      const reasons = [];
      if (state.wrongSinceLastWarning > WRONG_SPEND_LIMIT) {
        reasons.push(l === "cz" ? "Chybné výdaje překročily 100 € (" + state.wrongSinceLastWarning + " €)."
          : l === "ar" ? "الصرف الغلط عدّى ١٠٠ € (" + state.wrongSinceLastWarning + " €)."
          : "Wrong spend exceeded €100 (€" + state.wrongSinceLastWarning + ").");
      }
      if (state.health < MIN_HEALTH_LIMIT) {
        reasons.push(l === "cz" ? "Zdraví lídra kleslo pod 60 % (" + state.health + " %)."
          : l === "ar" ? "صحة القائد نزلت تحت ٦٠٪ (" + state.health + "٪)."
          : "Leader Health dropped below 60% (" + state.health + "%).");
      }
      if (state.team < MIN_TEAM_LIMIT) {
        reasons.push(l === "cz" ? "Pohoda týmu klesla pod 60 % (" + state.team + " %)."
          : l === "ar" ? "صحة الفريق نزلت تحت ٦٠٪ (" + state.team + "٪)."
          : "Team Wellbeing dropped below 60% (" + state.team + "%).");
      }
      const reasonText = reasons.join(" ");

      const prefix = l === "cz"
        ? "<strong>AI Trénink na míru — " + skillName + "</strong><br>" + reasonText + " " + tr(bank.lesson, "cz") + "<br><em>Dokončete Crash Exam níže (+1 Warning bude zapsán).</em>"
        : l === "ar"
        ? "<strong>تدريب AI مخصص — " + skillName + "</strong><br>" + reasonText + " " + tr(bank.lesson, "ar") + "<br><em>اجتز اختبار Crash Exam بالأسفل (+١ Warning سيتم تسجيله).</em>"
        : "<strong>Tailored AI Training — " + skillName + "</strong><br>" + reasonText + " " + tr(bank.lesson, "en") + "<br><em>Pass the Crash Exam below (+1 Warning will be logged).</em>";

      const questions = [
        {
          q: tr(bank.q1.q, l),
          opts: bank.q1.opts[l] || bank.q1.opts.en,
          correct: bank.q1.correct
        },
        {
          q: tr(bank.q2.q, l),
          opts: bank.q2.opts[l] || bank.q2.opts.en,
          correct: bank.q2.correct
        }
      ];

      return { skillKey, skillName, trainingHtml: prefix, questions, userAnswers: {}, failedMsg: "" };
    }

    // The AI coach runs through Leader Hub (POST /api/academy/coach). The Claude API key stays on the server.
    async function askCoach(prompt,kind='text'){
      let res,data;
      try{
        res=await fetch('/api/academy/coach',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt,kind})});
        data=await res.json().catch(()=>({}));
      }catch(e){throw new Error('Leader Hub is not reachable.');}
      if(!res.ok)throw new Error(data&&data.error?data.error:'AI coach error '+res.status);
      if(!data.content)throw new Error('The AI coach returned no text.');
      return data.content;
    }

    async function enrichExamWithGemini(lvl, rt, examObj) {
      if (!window.STA_SERVER_KEY_AVAILABLE) return examObj;

      const langLabel = state.lang === "cz" ? "Czech" : state.lang === "ar" ? "Arabic" : "English";
      const recentSteps = rt.stepsTaken.slice(-4);

      try {
        const prompt = "A new leader hit a limit (Wrong spend since warning: €" + state.wrongSinceLastWarning +
          " vs max €100; Health: " + state.health + "%, Team: " + state.team + "%, min 60%) in Level " + lvl.num +
          " (" + tr(lvl.topic, "en") + "), focusing on '" + examObj.skillName +
          "'. Recent steps: " + JSON.stringify(recentSteps) +
          ". Respond strictly in " + langLabel + " as JSON with keys: trainingSummary (3 concise coaching lines) and questions (array of 2 questions, each with q, opts array of 3 strings, and correct index 0..2).";

        const raw = await askCoach(prompt, 'exam');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed.trainingSummary && Array.isArray(parsed.questions) && parsed.questions.length >= 2) {
            examObj.trainingHtml = "<strong>AI Coaching (" + safeText(examObj.skillName) + "):</strong><br>" + safeText(String(parsed.trainingSummary)).split("\n").join("<br>");
            examObj.questions = parsed.questions.slice(0, 2);
          }
        }
      } catch (e) {
        // Keep tailored skill-specific exam fallback
      }
      return examObj;
    }

    function setExamAnswer(qIdx, optIdx) {
      if (!state.activeExam) return;
      state.activeExam.userAnswers[qIdx] = optIdx;
    }

    function submitCrashExam() {
      const ex = state.activeExam;
      if (!ex) return;
      const allCorrect = ex.questions.every((q, idx) => ex.userAnswers[idx] === q.correct);
      if (!allCorrect) {
        ex.failedMsg = state.lang === "cz"
          ? "Neprošel jste Crash Examem. Zkuste odpovědět znovu."
          : state.lang === "ar"
          ? "لم تجتز اختبار Crash Exam. راجع التدريب وأعد المحاولة."
          : "Crash Exam not passed. Review the training above and try again.";
        render();
        return;
      }

      if (state.wrongSinceLastWarning > WRONG_SPEND_LIMIT) state.wrongSinceLastWarning = 0;
      if (state.health < MIN_HEALTH_LIMIT) state.health = 65;
      if (state.team < MIN_TEAM_LIMIT) state.team = 65;

      state.warnings += 1;
      state.warningLog.unshift({
        num: state.warnings,
        level: state.currentLevelIdx + 1,
        skill: ex.skillName
      });
      state.activeExam = null;
      render();
    }

    function buildLocalAiEvaluation(lvl, rt, note) {
      const l = state.lang;
      const good = rt.stepsTaken.filter(s => s.healthDelta >= 0 && s.teamDelta >= 0 && s.wrongSpend === 0);
      const dip = rt.stepsTaken.filter(s => s.healthDelta < 0 || s.teamDelta < 0 || s.wrongSpend > 0);
      const posList = good.length ? good.slice(-3).map(s => "#" + s.step + " (" + tr(s.choiceObj, l) + ")").join(" • ") : "-";
      const negList = dip.length ? dip.slice(-3).map(s => "#" + s.step + " (" + tr(s.choiceObj, l) + ")").join(" • ") : "-";

      if (l === "cz") {
        return (note ? note + "<br>" : "") +
          "<strong>AI Hodnocení — Úroveň " + lvl.num + " (" + tr(lvl.topic, "cz") + ")</strong><br>" +
          "• Zdraví lídra: <strong>" + state.health + "%</strong> | Pohoda týmu: <strong>" + state.team + "%</strong> | Chybné: <strong>" + rt.levelWrong + " €</strong> | Ušetřeno: <strong>" + rt.levelSaved + " €</strong> | Varování: <strong>" + state.warnings + "/" + MAX_WARNINGS + "</strong><br>" +
          "• Podporující kroky: " + posList + "<br>" +
          "• Kroky se zátěží / výdajem: " + negList;
      }
      if (l === "ar") {
        return (note ? note + "<br>" : "") +
          "<strong>تقييم الذكاء الاصطناعي — المستوى " + lvl.num + " (" + tr(lvl.topic, "ar") + ")</strong><br>" +
          "• صحة القائد: <strong>" + state.health + "%</strong> | صحة الفريق: <strong>" + state.team + "%</strong> | صرف غلط: <strong>" + rt.levelWrong + " €</strong> | وفّرت: <strong>" + rt.levelSaved + " €</strong> | التحذيرات: <strong>" + state.warnings + "/" + MAX_WARNINGS + "</strong><br>" +
          "• خطوات إيجابية: " + posList + "<br>" +
          "• خطوات أثرت على الصحة أو الفريق أو الصرف: " + negList;
      }
      return (note ? note + "<br>" : "") +
        "<strong>AI Coach Evaluation — Level " + lvl.num + " (" + tr(lvl.topic, "en") + ")</strong><br>" +
        "• Leader Health: <strong>" + state.health + "%</strong> | Team Wellbeing: <strong>" + state.team + "%</strong> | Wrong Spend: <strong>€" + rt.levelWrong + "</strong> | Saved: <strong>€" + rt.levelSaved + "</strong> | Warnings: <strong>" + state.warnings + "/" + MAX_WARNINGS + "</strong><br>" +
        "• Supportive steps: " + posList + "<br>" +
        "• Strain / spend watchouts: " + negList;
    }

    async function generateAiDebrief(lvl, rt) {
      const fallback = buildLocalAiEvaluation(lvl, rt, "");
      if (!window.STA_SERVER_KEY_AVAILABLE) return fallback;

      const langLabel = state.lang === "cz" ? "Czech" : state.lang === "ar" ? "Arabic" : "English";
      const choices = rt.stepsTaken.map(s => ({
        step: s.step,
        choice: tr(s.choiceObj, state.lang),
        healthDelta: s.healthDelta,
        teamDelta: s.teamDelta,
        wrongSpend: s.wrongSpend,
        budgetDelta: s.budgetDelta
      }));

      try {
        const prompt = "Evaluate a new leader's 10 choices in Level " + lvl.num + " (" + tr(lvl.topic, "en") + ") in " + langLabel +
          ". Cover Wrong Spend (€" + rt.levelWrong + "), Leader Health (" + state.health + "%), Team Wellbeing (" + state.team + "%), Savings (€" + rt.levelSaved + "), and Warnings (" + state.warnings + "/" + MAX_WARNINGS + ")." +
          " Choices: " + JSON.stringify(choices) +
          ". Give 4 concise bullet points on budget/savings, health/team sustainability, strong choices, and next-level tip.";

        const text = await askCoach(prompt);
        return text ? safeText(String(text).trim()).split("\n").join("<br>") : fallback;
      } catch (e) {
        return fallback;
      }
    }

    async function chooseOption(optIdx) {
      if (state.activeExam) return;
      const lvl = LEVELS[state.currentLevelIdx];
      const rt = state.runtimes[state.currentLevelIdx];
      if (rt.completed || rt.busted) return;

      const node = lvl.nodes[rt.nodeId];
      const opt = node.options[optIdx];

      state.budget += opt.budgetDelta;
      state.health = clamp(state.health + opt.healthDelta);
      state.team = clamp(state.team + opt.teamDelta);

      rt.levelSaved += opt.saved;
      rt.levelSmart += opt.smartSpend;
      rt.levelWrong += opt.wrongSpend;

      state.totalSaved += opt.saved;
      state.totalSmart += opt.smartSpend;
      state.totalWrong += opt.wrongSpend;
      state.wrongSinceLastWarning += opt.wrongSpend;

      rt.stepsTaken.push({
        step: node.stepNum,
        choiceObj: opt.label,
        budgetDelta: opt.budgetDelta,
        wrongSpend: opt.wrongSpend,
        healthDelta: opt.healthDelta,
        teamDelta: opt.teamDelta,
        skillKey: opt.skillKey || lvl.defaultSkillKey
      });

      if (opt.next) {
        rt.nodeId = opt.next;
      } else {
        rt.completed = true;
      }

      // Limitation triggers if Wrong Spend > €100 OR Leader Health < 60% OR Team Wellbeing < 60%
      if (
        state.wrongSinceLastWarning > WRONG_SPEND_LIMIT ||
        state.health < MIN_HEALTH_LIMIT ||
        state.team < MIN_TEAM_LIMIT
      ) {
        const weakKey = detectWeakSkillKey(lvl, rt, opt);
        const baseExam = buildCustomTrainingAndExam(lvl, rt, weakKey);
        state.activeExam = baseExam;
        render();
        state.activeExam = await enrichExamWithGemini(lvl, rt, baseExam);
        render();
        return;
      }

      if (state.budget <= 0) {
        state.budget = 0;
        rt.busted = true;
        rt.aiEvaluation = buildLocalAiEvaluation(lvl, rt, "<span class='neg'>Budget exhausted (€0) — retry this level.</span>");
        render();
        return;
      }

      if (rt.completed) {
        rt.aiEvaluation = "Evaluating...";
        render();
        rt.aiEvaluation = await generateAiDebrief(lvl, rt);
      }
      render();
    }

    function retryCurrentLevel() {
      const idx = state.currentLevelIdx;
      const rt = state.runtimes[idx];
      state.totalSaved -= rt.levelSaved;
      state.totalSmart -= rt.levelSmart;
      state.totalWrong -= rt.levelWrong;
      const netUsed = rt.stepsTaken.reduce((acc, s) => acc + s.budgetDelta, 0);
      state.budget -= netUsed;
      if (state.budget <= 0) state.budget = 600;
      if (state.health < 70) state.health = 75;
      if (state.team < 70) state.team = 75;
      state.runtimes[idx] = createLevelRuntime(idx);
      state.activeExam = null;
      render();
    }

    function nextLevel() {
      if (state.currentLevelIdx < LEVELS.length - 1) {
        state.currentLevelIdx += 1;
        render();
      }
    }

    function resetAll() {
      state.currentLevelIdx = 0;
      state.budget = 1200;
      state.totalSaved = 0;
      state.totalSmart = 0;
      state.totalWrong = 0;
      state.wrongSinceLastWarning = 0;
      state.health = 80;
      state.team = 80;
      state.warnings = 0;
      state.warningLog = [];
      state.activeExam = null;
      state.runtimes = LEVELS.map((_, i) => createLevelRuntime(i));
      render();
    }

    function render() {
      try {
        const ui = UI_TEXT[state.lang];
        const root = document.getElementById("appRoot");
        root.setAttribute("dir", state.lang === "ar" ? "rtl" : "ltr");

        document.getElementById("uiTitle").textContent = ui.title;
        document.getElementById("uiSub").textContent = ui.sub;
        document.getElementById("lblBudget").textContent = ui.budget;
        document.getElementById("lblWrong").textContent = ui.wrong;
        document.getElementById("lblHealth").textContent = ui.health;
        document.getElementById("lblTeam").textContent = ui.team;
        document.getElementById("lblWarnings").textContent = ui.warnings;
        document.getElementById("lblSaved").textContent = ui.saved;
        document.getElementById("lblLogTitle").textContent = ui.logTitle;
        document.getElementById("lblLogSub").textContent = ui.logSub;
        document.getElementById("btnReset").textContent = ui.reset;
        document.getElementById("btnTheme").textContent = state.theme === "dark" ? ui.themeLight : ui.themeDark;

        document.getElementById("btnEn").className = "btn" + (state.lang === "en" ? " active" : "");
        document.getElementById("btnCz").className = "btn" + (state.lang === "cz" ? " active" : "");
        const btnAr = document.getElementById("btnAr");
        btnAr.style.display = state.showArabic ? "inline-block" : "none";
        btnAr.className = "btn" + (state.lang === "ar" ? " active" : "");
        document.getElementById("btnToggleAr").textContent = state.showArabic ? "Hide AR" : "Show AR";

        document.getElementById("hudBudget").textContent = "€" + state.budget.toLocaleString();
        const wEl = document.getElementById("hudWrong");
        wEl.textContent = "€" + state.wrongSinceLastWarning + " / €" + WRONG_SPEND_LIMIT;
        wEl.className = "v " + (state.wrongSinceLastWarning > WRONG_SPEND_LIMIT ? "neg" : "warn");

        const hEl = document.getElementById("hudHealth");
        hEl.textContent = state.health + "%";
        hEl.className = "v " + (state.health < MIN_HEALTH_LIMIT ? "neg" : "warn");

        const tEl = document.getElementById("hudTeam");
        tEl.textContent = state.team + "%";
        tEl.className = "v " + (state.team < MIN_TEAM_LIMIT ? "neg" : "pos");

        document.getElementById("hudWarnings").textContent = state.warnings + " / " + MAX_WARNINGS;
        document.getElementById("hudSaved").textContent = "€" + state.totalSaved.toLocaleString();

        const strip = document.getElementById("levelStrip");
        strip.innerHTML = "";
        LEVELS.forEach((lvl, idx) => {
          const rt = state.runtimes[idx];
          const chip = document.createElement("button");
          chip.className = "lvl-chip" + (idx === state.currentLevelIdx ? " active" : "") + (rt.completed && idx !== state.currentLevelIdx ? " done" : "");
          const shortName = tr(lvl.topic, state.lang).split(" ").slice(0, 2).join(" ");
          chip.textContent = "L" + lvl.num + ": " + shortName + (rt.completed ? " ✓" : "");
          chip.onclick = () => {
            if (state.activeExam) return;
            state.currentLevelIdx = idx;
            render();
          };
          strip.appendChild(chip);
        });

        const lvl = LEVELS[state.currentLevelIdx];
        const rt = state.runtimes[state.currentLevelIdx];
        const stage = document.getElementById("stageCard");

        if (state.activeExam) {
          const ex = state.activeExam;
          stage.innerHTML =
            "<div class='warning-banner'>" +
              "<div style='font-size:16px;font-weight:900;color:var(--bad);'>" +
                (state.lang === "cz"
                  ? "LIMIT PŘEKROČEN — AI TRÉNINK A CRASH EXAM"
                  : state.lang === "ar"
                  ? "تجاوز حد الأمان / الصرف — تدريب واختبار AI مخصص"
                  : "LIMITATION TRIGGERED — TAILORED AI TRAINING & CRASH EXAM") +
              "</div>" +
              "<div class='panel-box' style='font-size:13px;line-height:1.55;'>" + ex.trainingHtml + "</div>" +
              ex.questions.map((q, qIdx) =>
                "<div class='exam-q'>" +
                  "<div style='font-weight:700;font-size:13px;'>" + q.q + "</div>" +
                  q.opts.map((optText, oIdx) =>
                    "<label class='exam-opt'>" +
                      "<input type='radio' name='exam_q_" + qIdx + "' " + (ex.userAnswers[qIdx] === oIdx ? "checked" : "") + " data-change='setExamAnswer(" + qIdx + "," + oIdx + ")' />" +
                      "<span>" + optText + "</span>" +
                    "</label>"
                  ).join("") +
                "</div>"
              ).join("") +
              (ex.failedMsg ? "<div class='neg' style='font-size:13px;'>" + ex.failedMsg + "</div>" : "") +
              "<div><button class='btn-primary' data-click='submitCrashExam()'>" +
                (state.lang === "cz" ? "Odeslat Crash Exam (+1 Warning)"
                  : state.lang === "ar" ? "تسليم الاختبار (+١ Warning واستكمال)"
                  : "Submit Crash Exam (+1 Warning & Continue)") +
              "</button></div>" +
            "</div>";
        } else if (rt.busted || rt.completed) {
          stage.innerHTML =
            "<div class='panel-box' style='border-color:" + (rt.busted ? "var(--bad)" : "#78faae") + "'>" +
              "<div style='font-size:16px;font-weight:800;color:" + (rt.busted ? "var(--bad)" : "var(--text)") + "'>" +
                (rt.busted ? "LEVEL " + lvl.num + " — BUDGET EXHAUSTED" : "LEVEL " + lvl.num + " COMPLETED — AI EVALUATION") +
              "</div>" +
              "<div style='font-size:13px;'>" +
                "<span class='warn'>Health: " + state.health + "%</span> • " +
                "<span class='pos'>Team: " + state.team + "%</span> • " +
                "<span class='neg'>Wrong: €" + rt.levelWrong + "</span> • " +
                "<span class='pos'>Saved: €" + rt.levelSaved + "</span> • " +
                "<span class='warn'>Warnings: " + state.warnings + "/" + MAX_WARNINGS + "</span>" +
              "</div>" +
              "<div style='font-size:13px;line-height:1.55;'>" + rt.aiEvaluation + "</div>" +
              "<div style='display:flex;gap:8px;flex-wrap:wrap;'>" +
                "<button class='btn-warn' data-click='retryCurrentLevel()'>" + ui.retryBtn(lvl.num) + "</button>" +
                (!rt.busted && state.currentLevelIdx < LEVELS.length - 1
                  ? "<button class='btn-primary' data-click='nextLevel()'>" + ui.nextBtn(lvl.num + 1) + "</button>"
                  : (!rt.busted ? "<span class='topic-tag'>" + ui.allDone + "</span>" : "")) +
              "</div>" +
            "</div>";
        } else {
          const node = lvl.nodes[rt.nodeId];
          stage.innerHTML =
            "<div class='meta-row'>" +
              "<span class='topic-tag'>" + ui.levelOf(lvl.num, tr(lvl.topic, state.lang)) + "</span>" +
              "<span class='step-tag'>" + ui.stepOf(node.stepNum) + "</span>" +
            "</div>" +
            "<h2 class='scene-title'>" + tr(node.title, state.lang) + "</h2>" +
            "<p class='scene-story'>" + tr(node.story, state.lang) + "</p>" +
            "<div class='choices'>" +
              node.options.map((opt, idx) => {
                const skObj = SKILL_BANK[opt.skillKey] || SKILL_BANK.cost_discipline;
                return "<button class='choice' data-click='chooseOption(" + idx + ")'>" +
                  "<div class='choice-top'>" +
                    "<span>" + tr(opt.label, state.lang) + "</span>" +
                    "<span class='" + (opt.budgetDelta >= 0 ? "pos" : "neg") + "'>" + (opt.budgetDelta >= 0 ? "+" : "") + "€" + opt.budgetDelta + "</span>" +
                  "</div>" +
                  "<div class='choice-sub'>" + opt.hint + " • " + tr(skObj.title, state.lang) + "</div>" +
                "</button>";
              }).join("") +
            "</div>";
        }

        const warnEl = document.getElementById("warningHistory");
        if (state.warningLog.length) {
          warnEl.innerHTML = "<div class='panel-box' style='margin-bottom:10px;border-color:var(--warn);'>" +
            "<div class='warn' style='font-size:12px;'>42-Style Warning Record (" + state.warnings + "/" + MAX_WARNINGS + ")</div>" +
            state.warningLog.map(w =>
              "<div style='font-size:12px;'><strong>Warning #" + w.num + "</strong> (L" + w.level + "): " + w.skill + "</div>"
            ).join("") +
          "</div>";
        } else {
          warnEl.innerHTML = "";
        }

        const histEl = document.getElementById("stepHistory");
        if (!rt.stepsTaken.length) {
          histEl.innerHTML = "<div style='color:var(--muted);font-size:13px;'>" + ui.emptyLog + "</div>";
        } else {
          histEl.innerHTML = rt.stepsTaken.slice().reverse().map(s =>
            "<div class='step-log'>" +
              "<div><strong>#" + s.step + ":</strong> " + tr(s.choiceObj, state.lang) + "</div>" +
              "<div style='color:var(--muted);'>Health " + (s.healthDelta >= 0 ? "+" : "") + s.healthDelta + "% • Team " + (s.teamDelta >= 0 ? "+" : "") + s.teamDelta + "% • Wrong: €" + s.wrongSpend + " • Budget: <span class='" + (s.budgetDelta >= 0 ? "pos" : "neg") + "'>" + (s.budgetDelta >= 0 ? "+" : "") + "€" + s.budgetDelta + "</span></div>" +
            "</div>"
          ).join("");
        }
      } catch (err) {
        document.getElementById("stageCard").innerHTML = "<div class='neg'>Error: " + err.message + "</div>";
      }
    }


    // Consolidated ŠTA story campaign: original 12 missions + original 10-step simulation untouched.
    const MISSIONS=[
 {title:'The first 15 minutes',short:'Shift handover',type:'Orientation',pos:[-62,-76],icon:'☀️',badge:'Shift Starter',scenario:'You arrive for your first shift. The previous supervisor is leaving, and the team is already asking for priorities. What should you do first?',choices:[['Start assigning tasks immediately without checking outstanding issues.',0,'Fast is not always informed. Important production or people risks may be missed.'],['Review the handover, outstanding safety/quality items and staffing, then brief the team.',3,'Great call. A structured handover helps align priorities, clarify risks and make the shift predictable.'],['Ask the most experienced operator to decide everything for you.',1,'Experienced colleagues are valuable, but accountability and the big picture remain with the supervisor.']],guide:'Start with a structured handover: unresolved safety alerts, quality deviations, staffing, critical changes and clear escalation contacts.',source:'Validate the local shift-handover procedure with Škoda operations.'},
 {title:'One person missing',short:'Safe staffing',type:'Workforce',pos:[0,-76],icon:'👥',badge:'Safe Staffing',scenario:'A trained operator calls in sick just before a critical station starts. The production target is under pressure. What is your next move?',choices:[['Use a verified skills/qualification record to find an authorised replacement and arrange cover.',3,'Correct principle. Match people to tasks they are trained and authorised to do, then update the plan.'],['Move a nearby untrained employee straight into the station.',0,'Not safe. An unqualified assignment may create injury and quality risks.'],['Leave the role empty and say nothing until the end of the shift.',1,'Escalate early and communicate the temporary plan rather than leaving the process unmanaged.']],guide:'Check training and authorisation for the specific task. Follow local staffing, attendance and escalation procedures.',source:'The real skill-matrix and absence workflow must be confirmed by Škoda HR/operations.'},
 {title:'Where is the answer?',short:'Find a policy',type:'Information',pos:[62,-76],icon:'🔎',badge:'Information Pathfinder',scenario:'A colleague asks about an unfamiliar leave arrangement. Someone offers advice they heard last year. How do you respond?',choices:[['Open an approved information source and contact HR when the interpretation is unclear.',3,'Good judgement. Verification beats a confident but outdated answer.'],['Repeat the informal advice so the team does not wait.',0,'Policies and entitlements should not be guessed from rumours.'],['Tell them never to ask you questions like this.',0,'A supervisor should help employees find reliable information even when they do not know the answer.']],guide:'Give a route to the correct information rather than pretending to know. Check version, applicability and HR contact.',source:'Insert approved Škoda intranet and HR links after stakeholder review.'},
 {title:'The shift disagreement',short:'Resolve conflict',type:'People',pos:[90,-49],icon:'💬',badge:'Fair Mediator',scenario:'Two specialists argue loudly about weekend shift allocations. Others look uncomfortable. How do you approach them?',choices:[['Speak with those involved privately, hear both perspectives and agree on an equitable follow-up.',3,'Well handled. Active listening, confidentiality and transparent criteria build trust.'],['Publicly blame the louder employee as a warning to others.',0,'Public humiliation can deepen conflict and damage trust.'],['Ignore the argument and hope it resolves itself.',0,'Avoidance risks allowing the conflict to escalate.']],guide:'Use neutral questions, privacy, documented agreements and escalation if harassment or discrimination is alleged.',source:'Confirm formal employee relations escalation routes with Škoda HR.'},
 {title:'Performance dip',short:'Coach, don’t guess',type:'Coaching',pos:[90,0],icon:'🎯',badge:'Coaching Partner',scenario:'A capable team member has missed quality checks twice. Their usual performance is strong. What should you do?',choices:[['Call them careless in front of the team.',0,'Public blame does not establish the cause or help prevent recurrence.'],['Explore the facts one-to-one, listen, identify barriers and agree on specific support and follow-up.',3,'Strong coaching. Combine accountability with curiosity and a measurable improvement plan.'],['Quietly change all their duties without telling them why.',1,'Changing work can sometimes help, but do not skip communication and understanding the problem.']],guide:'Use specific observations, open questions, a clear next step and a dated check-in. Document only as required by policy.',source:'Performance management steps need local HR approval.'},
 {title:'A voice not heard',short:'Speak-up culture',type:'Trust',pos:[90,49],icon:'🗣️',badge:'Trust Builder',scenario:'A new colleague quietly mentions they feel unsafe raising a concern about the line. How can you help?',choices:[['Promise absolute secrecy regardless of the issue.',1,'Show care, but avoid guarantees you may not be able to keep where safety or reporting duties apply.'],['Tell them they should toughen up.',0,'Dismissing concerns undermines psychological safety and can conceal risk.'],['Listen respectfully, explain reporting channels and escalate serious issues appropriately.',3,'Good. People speak up when concerns are taken seriously and handled transparently.']],guide:'Thank the reporter, avoid retaliation, explain confidentiality limits and use the appropriate speak-up or safety channel.',source:'Actual whistleblowing and reporting channels must be linked after verification.'},
 {title:'The spill near Dock 4',short:'Act on a hazard',type:'Safety',pos:[62,76],icon:'🚧',badge:'Hazard Spotter',scenario:'A forklift route is partially blocked by a fluid spill. A delivery is already late. What is the right response?',choices:[['Keep deliveries moving and clean it after lunch.',0,'Allowing traffic across a known hazard can create injuries and more serious disruption.'],['Secure the area, communicate the hazard and call the designated trained response team.',3,'Exactly. Prioritise hazard control and trained response, then update operational plans.'],['Ask an untrained colleague to quickly wipe up the unknown substance.',0,'Unknown substances can require trained handling and protective controls.']],guide:'Isolate the hazard, notify the responsible team, protect people first and record/report as local procedures require.',source:'Škoda HSE should validate the precise incident response and reporting process.'},
 {title:'The quality alert',short:'Quality first',type:'Quality',pos:[0,76],icon:'✔️',badge:'Quality Guardian',scenario:'A quality sensor flags a possible defect in a batch. Production is running at full speed. What should you do?',choices:[['Follow the defined containment/escalation procedure and involve quality specialists.',3,'Correct. Contain uncertain product per procedure before further exposure.'],['Delete the alert because the sensor is sometimes wrong.',0,'Overriding controls without verification creates avoidable risk.'],['Wait until the shift ends to notify anybody.',0,'Prompt escalation supports traceability and timely decisions.']],guide:'Use the defined stop/contain/check/escalate workflow; do not independently clear an alert outside your authority.',source:'Exact quality gates and stop-line authority are site-specific and require validation.'},
 {title:'Overtime under pressure',short:'Fatigue & fairness',type:'Planning',pos:[-62,76],icon:'⏰',badge:'Responsible Planner',scenario:'Unexpected delays create a request for extra work at the end of a long shift. What should you check before changing the plan?',choices:[['Ask the same tired people to stay with no review.',0,'Fatigue, rest requirements and fairness must not be overlooked.'],['Review applicable work/rest rules, staffing options and employee constraints before escalation and agreement.',3,'Good balance of care, compliance and delivery planning.'],['Offer private exceptions to whoever agrees fastest.',0,'Unapproved arrangements may be inequitable and non-compliant.']],guide:'Consider working time, breaks/rest, authorisation, available support and clear communication before promising overtime.',source:'Local agreements and Czech labour-law application should be checked with Škoda HR.'},
 {title:'Growth conversation',short:'Develop potential',type:'Learning',pos:[-90,49],icon:'🌱',badge:'Talent Grower',scenario:'A top operator wants progression but assumes the only way forward is a promotion today. How do you support them?',choices:[['Discuss skills, stretch assignments, mentoring and a realistic development plan.',3,'Strong. Specific learning goals and visible opportunities create progress even between promotions.'],['Guarantee a future role you cannot approve.',0,'Unapproved promises can undermine trust.'],['Suggest they wait until their next annual review.',1,'An annual conversation is useful, but development should not stop between formal reviews.']],guide:'Ask about strengths, goals, capability gaps and learning opportunities; connect to approved development programmes.',source:'Link actual Škoda Academy / LMS resources after L&D review.'},
 {title:'A new digital tool',short:'Lead change',type:'Digital',pos:[-90,0],icon:'📱',badge:'Change Champion',scenario:'A new digital quality-check process launches. Several experienced colleagues prefer the old method. How should you lead adoption?',choices:[['Set up hands-on demos, listen to friction points and pair peers for practical support.',3,'Exactly. People adopt change more confidently with participation, training and constructive feedback loops.'],['Threaten anyone who is slow to learn.',0,'Fear encourages workarounds and can worsen adoption.'],['Send a long PDF and assume training is complete.',1,'Documentation helps, but hands-on support and feedback are needed.']],guide:'Explain the why, demonstrate the workflow, make practice safe, gather feedback and route system defects to owners.',source:'Technical workflow and training content require IT/L&D input.'},
 {title:'AI and sensitive data',short:'Responsible AI',type:'Digital safety',pos:[-90,-49],icon:'🔐',badge:'Digital Trust Keeper',scenario:'A teammate wants to paste an employee case, including personal details, into a public AI chatbot to draft an HR response. What is the best action?',choices:[['Use only approved tools, minimise personal data and ask HR/privacy/IT for the correct route.',3,'Correct principle. Respect confidentiality and approved data handling before using AI to assist.'],['Paste everything into the public tool because it is faster.',0,'Unapproved disclosure of personal data creates serious privacy and trust risks.'],['Avoid all digital assistance forever.',1,'Tools can help if they are approved and used with appropriate controls.']],guide:'Check tool approval, data classification, access rights and human review. Never assume a public chatbot is authorised.',source:'Škoda IT/security/privacy teams should validate approved AI tooling.'}
];

    // Merge the 12 original Field Missions INTO the 100-stop main campaign.
    // Same scenario appears for all branching node variants of its assigned step.
    const EMBEDDED_FIELD_STOPS=[0,8,15,23,31,40,48,57,65,73,82,91];
    const EMBEDDED_FIELD_BY_STOP=new Map();
    EMBEDDED_FIELD_STOPS.forEach((zeroBasedStop,missionIndex)=>{
      const levelIndex=Math.floor(zeroBasedStop/10),stepNumber=(zeroBasedStop%10)+1;
      const mission=MISSIONS[missionIndex],chapter=LEVELS[levelIndex];
      EMBEDDED_FIELD_BY_STOP.set(zeroBasedStop,{mission,missionIndex});
      Object.values(chapter.nodes).filter(n=>n.stepNum===stepNumber).forEach(n=>{
        n.title={en:mission.title,cz:mission.title,ar:mission.title};
        n.story={en:mission.scenario,cz:mission.scenario,ar:mission.scenario};
        n.options.forEach((opt,i)=>{
          const choice=mission.choices[i];
          opt.label={en:choice[0],cz:choice[0],ar:choice[0]};
          opt.fieldFeedback=choice[2];opt.fieldBadge=mission.badge;
          if(choice[1]===3){opt.healthDelta=4;opt.teamDelta=7;opt.wrongSpend=0;opt.saved=65;opt.budgetDelta=0;opt.smartSpend=0;}
          else if(choice[1]===1){opt.healthDelta=-2;opt.teamDelta=-3;opt.wrongSpend=12;opt.saved=0;opt.budgetDelta=-12;opt.smartSpend=0;}
          else {opt.healthDelta=-8;opt.teamDelta=-11;opt.wrongSpend=30;opt.saved=0;opt.budgetDelta=-30;opt.smartSpend=0;}
          opt.hint=choice[1]===3?'Responsible leadership • Strong team outcome':'Consider safety, trust and process consequences';
        });
      });
    });
    const ACADEMY_SAVE_KEY = 'sta_2d_field_missions_v1';
    const field = {selected:0,completed:[],responses:{},xp:0};
    function restoreField(){
    try {
      const saved = JSON.parse(academyStore.getItem(ACADEMY_SAVE_KEY)||'null');
      if(saved && Array.isArray(saved.completed)) {
        field.completed=saved.completed.filter(n=>Number.isInteger(n)&&n>=0&&n<12);
        field.responses=(saved.responses&&typeof saved.responses==='object')?saved.responses:{};
        field.xp=field.completed.reduce((a,n)=>a+(MISSIONS[n].choices[field.responses[n]]?.[1]===3?150:70),0);
      }
    } catch(e){ console.warn('Campaign save unavailable:',e.message); }
    }
    let displayMode='field';
    function switchMode(mode){
      displayMode=mode==='routine'?'routine':'field';
      document.getElementById('academyMode').hidden=displayMode!=='field';
      document.getElementById('routineMode').hidden=displayMode!=='routine';
      
      
      if(displayMode==='field') renderField();else render();
    }
    function safeText(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
    function fieldUnlocked(i){return i===0 || field.completed.includes(i-1);}
    function selectField(i){if(!fieldUnlocked(i))return;field.selected=i;renderField();}
    function answerField(i){
      const n=field.selected;
      if(field.completed.includes(n))return;
      const m=MISSIONS[n];if(!m.choices[i])return;
      field.responses[n]=i;
      field.completed.push(n);
      field.xp+=m.choices[i][1]===3?150:70;
      try{academyStore.setItem(ACADEMY_SAVE_KEY,JSON.stringify(field));}catch(e){console.warn('Save failed',e)}
      renderField();
    }
    function nextField(){
      if(field.selected<11 && fieldUnlocked(field.selected+1)){field.selected++;renderField();}
    }
    function renderField(){
      const m=MISSIONS[field.selected], finished=field.completed.includes(field.selected), picked=field.responses[field.selected];
      const best=m.choices.findIndex(c=>c[1]===3), score=finished?m.choices[picked][1]:0;
      document.getElementById('academyDone').textContent=field.completed.length+'/12';
      document.getElementById('academyXP').textContent=field.xp.toLocaleString();
      document.getElementById('academyAwards').textContent=field.completed.length;
      document.getElementById('academyProgress').style.width=(field.completed.length/12*100)+'%';
      document.getElementById('academyNav').innerHTML=MISSIONS.map((x,i)=>{
        const done=field.completed.includes(i),active=i===field.selected,locked=!fieldUnlocked(i);
        return `<button type="button" ${locked?'disabled':''} class="${active?'active':''}" data-click="selectField(${i})"><span class="academyNum">${String(i+1).padStart(2,'0')}</span><span class="navTitle">${safeText(x.short)}<small>${safeText(x.type)} · ${done?'✓ Completed':locked?'🔒 Locked':'Ready'}</small></span><span>${done?'🏅':active?'➜':''}</span></button>`;
      }).join('');
      let out=`<div class="sceneHero"><div><div class="eyebrow">LEVEL ${String(field.selected+1).padStart(2,'0')} · ${safeText(m.type.toUpperCase())}</div><h2>${safeText(m.title)}</h2><p>FIELD MISSION · LEADERSHIP DECISION</p></div><div class="heroArt"><span aria-hidden="true">${m.icon}</span></div></div>
        <p class="storyBox">${safeText(m.scenario)}</p><div class="academyKicker">WHAT WOULD YOU DO?</div>`;
      out+=m.choices.map((c,i)=>`<button type="button" class="academyChoice ${finished&&i===best?'best':''} ${finished&&picked===i?'picked':''}" ${finished?'disabled':''} data-click="answerField(${i})"><b>${'ABC'[i]}</b><span>${safeText(c[0])}</span></button>`).join('');
      if(finished){
        const chosen=m.choices[picked];
        out+=`<div class="feedbackBox"><h3>${score===3?'✅ Excellent leadership decision':score===1?'⚠️ Partly effective':'⚠️ Review your decision'}</h3><p>${safeText(chosen[2])}</p><p><strong>Mentor guidance:</strong> ${safeText(m.guide)}</p></div>
          <div class="awardStrip"><span class="awardIcon">🏅</span><div><strong>${safeText(m.badge)}</strong><small>${score===3?'GOLD DISTINCTION · +150 XP':'PARTICIPATION AWARD · +70 XP'}</small></div></div>
          <div class="academyActions">${field.selected<11?'<button class="btn-primary" type="button" data-click="nextField()">CONTINUE TO NEXT MISSION →</button>':'<button class="btn-primary" type="button" data-click=\"switchMode(\'routine\')\">OPEN MANAGEMENT SIMULATIONS →</button>'}<button class="btn" type="button" data-click="switchMode('routine')">Budget simulation</button></div>`;
      } else {
        out+=`<div class="feedbackBox"><strong>🧭 Mentor briefing</strong><p>${safeText(m.guide)}</p></div>`;
      }
      out+=`<p class="noteSmall" style="margin-top:16px">Training concept only. Site-specific policies and procedures must be validated with Škoda HR, HSE and L&D.</p>`;
      document.getElementById('academyStage').innerHTML=out;
    }
    const originalResetAll=resetAll;
    resetAll=function(){
      const yes=window.confirm('Reset the 10 management simulations? Field mission awards will be preserved.');
      if(yes) originalResetAll();
    };


// --------------------------------------------------------------
//  ŠTA Living Campus: animation & navigation over the original
//  10 × 10 decisions, budgets, coaching, exam and bonus storyline.
// --------------------------------------------------------------
const CAMPUS_SAVE='sta_living_campus_v1';
const DISTRICTS=[
 {name:'HOME · MORNING',emoji:'🏠',x:250,y:180,zone:'Home & commute'},
 {name:'CAMPUS GATE',emoji:'🚧',x:650,y:180,zone:'Campus entrance'},
 {name:'HR OFFICE',emoji:'👥',x:1050,y:180,zone:'HR & people'},
 {name:'SAFETY CENTER',emoji:'🦺',x:1450,y:180,zone:'Safety & wellbeing'},
 {name:'PRODUCTION LINE',emoji:'🏭',x:1450,y:480,zone:'Manufacturing hall'},
 {name:'QUALITY LAB',emoji:'🔬',x:1050,y:480,zone:'Quality engineering'},
 {name:'SUPERVISOR OFFICE',emoji:'🗂️',x:650,y:480,zone:'Your office'},
 {name:'TEAM HUB',emoji:'☕',x:250,y:480,zone:'Team & break area'},
 {name:'TRAINING ACADEMY',emoji:'🎓',x:250,y:780,zone:'Academy & learning'},
 {name:'DIGITAL STUDIO',emoji:'💻',x:650,y:780,zone:'Digital & AI'},
 {name:'FINANCE OFFICE',emoji:'💶',x:1050,y:780,zone:'Budget & resources'},
 {name:'CAREER CENTER',emoji:'🌱',x:1450,y:780,zone:'Career development'}
];
// Each level has 10 geographically distinct visits, mapped to its theme.
const LEVEL_ROUTES=[
 [0,1,6,4,7,2,6,3,4,0],
 [6,2,7,3,2,6,1,2,7,0],
 [1,2,8,4,6,5,7,2,8,6],
 [6,7,4,2,6,3,7,6,5,0],
 [7,6,2,4,7,8,3,6,7,0],
 [8,7,4,6,2,8,7,6,4,0],
 [11,8,6,4,2,7,11,8,6,0],
 [9,6,4,5,2,9,8,6,3,0],
 [10,6,4,10,5,2,10,7,6,0],
 [3,4,5,2,6,3,8,4,6,0]
];
const world={x:80,y:180,angle:0,speed:0,autopilot:false,route:[],destination:-1,arrived:false,taskOpen:false,zoom:false,paused:false,keys:{},lastStep:'',lastTime:0,traffic:[],peds:[],frame:0};
const MAP_W=1700,MAP_H=960;
const mapCanvas=document.getElementById('campusMap'),g2=mapCanvas.getContext('2d');
for(let i=0;i<15;i++)world.traffic.push({x:250+(i%4)*400,y:[180,480,780][Math.floor(i/4)%3],dir:i%2?1:-1,rate:24+(i*7)%29,col:['#efc05b','#e6e9ec','#26785e','#e47b68'][i%4]});
for(let i=0;i<30;i++)world.peds.push({x:125+(i%6)*275,y:110+Math.floor(i/6)*175,phase:i*2.7,col:['#294f7b','#c4a26e','#588a6d','#ce8b77'][i%4]});
function tripStep(){return state.currentLevelIdx*10+Math.min(10,state.runtimes[state.currentLevelIdx].stepsTaken.length+1)}
function targetIndex(){const idx=state.currentLevelIdx,rt=state.runtimes[idx];return LEVEL_ROUTES[idx][Math.min(9,rt.stepsTaken.length)]}
function isCurrentDone(){const rt=state.runtimes[state.currentLevelIdx];return !!(rt.completed||rt.busted)}
function saveJourney(){
 try{academyStore.setItem(CAMPUS_SAVE,JSON.stringify({state:{currentLevelIdx:state.currentLevelIdx,budget:state.budget,totalSaved:state.totalSaved,totalSmart:state.totalSmart,totalWrong:state.totalWrong,wrongSinceLastWarning:state.wrongSinceLastWarning,health:state.health,team:state.team,warnings:state.warnings,warningLog:state.warningLog,runtimes:state.runtimes.map(r=>({...r,aiEvaluation:typeof r.aiEvaluation==='string'?r.aiEvaluation:''}))},car:{x:world.x,y:world.y,angle:world.angle}}))}catch(e){console.warn('Progress not saved',e.message)}
}
function loadJourney(){
 try{const item=JSON.parse(academyStore.getItem(CAMPUS_SAVE)||'null');if(!item?.state||!Array.isArray(item.state.runtimes)||item.state.runtimes.length!==10)return;const data=item.state;Object.keys(data).forEach(k=>{if(k!=='runtimes'&&k in state)state[k]=data[k]});state.runtimes=data.runtimes.map((r,i)=>({...createLevelRuntime(i),...r}));if(item.car){world.x=+item.car.x||80;world.y=+item.car.y||180;world.angle=+item.car.angle||0}}catch(e){console.warn('Progress restore skipped',e.message)}
}
const originalChoose=chooseOption;
chooseOption=async function(idx){
 if(!world.taskOpen||!world.arrived)return;
 const before=state.runtimes[state.currentLevelIdx].stepsTaken.length;
 await originalChoose(idx);
 const after=state.runtimes[state.currentLevelIdx].stepsTaken.length;
 if(after>before){
  const stop=state.currentLevelIdx*10+before,integrated=EMBEDDED_FIELD_BY_STOP.get(stop);
  if(integrated){const chosen=integrated.mission.choices[idx],label=chosen?.[1]===3?'🏅 GOLD':'🏅 COMPLETED';
    showTravelMessage(label+' · '+integrated.mission.badge+' · '+(chosen?.[2]||''),true);
  }
  world.taskOpen=!!state.activeExam||isCurrentDone();world.arrived=false;world.autopilot=false;world.route=[];world.destination=-1;world.speed=0;if(!world.taskOpen){setTimeout(()=>{showTravelMessage(integrated?'🏅 '+integrated.mission.badge+' earned. Follow the arrow to your next stop.':'Decision recorded. Follow the arrow to your next checkpoint.');updateJourneyUI()},30)}saveJourney()}
 updateJourneyUI();
};
const originalSubmit=submitCrashExam;
submitCrashExam=function(){originalSubmit();if(!state.activeExam){world.taskOpen=isCurrentDone();world.arrived=false;updateJourneyUI();saveJourney()}};
const originalNextLevel=nextLevel;
nextLevel=function(){originalNextLevel();world.taskOpen=false;world.arrived=false;world.autopilot=false;world.route=[];world.destination=-1;world.speed=0;updateJourneyUI();saveJourney()};
const originalRetryLevel=retryCurrentLevel;
retryCurrentLevel=function(){originalRetryLevel();world.taskOpen=false;world.arrived=false;world.destination=-1;updateJourneyUI();saveJourney()};
const CHAPTER_AWARDS=['First Shift Pathfinder','People Operations Guardian','Talent Onboarding Champion','Conflict Navigator','Culture Builder','Team Coach','Career Mentor','Digital Transformation Leader','Budget Steward','Safety & Integrity Guardian'];
const originalRender=render;
render=function(){originalRender();updateJourneyUI();
  const r=state.runtimes[state.currentLevelIdx];
  if(r.completed){const gold=r.stepsTaken.filter(a=>a.wrongSpend===0&&a.healthDelta>=0&&a.teamDelta>=0).length;
   const award=document.createElement('div');award.className='awardStrip';award.style.marginTop='16px';
   award.innerHTML='<span class="awardIcon">🏆</span><div><strong>'+CHAPTER_AWARDS[state.currentLevelIdx]+'</strong><small>CHAPTER AWARD • '+gold+'/10 supportive decisions • +'+(gold*50+200)+' XP</small></div>';
   document.getElementById('stageCard').append(award);
  }

  document.querySelectorAll('#levelStrip .lvl-chip').forEach((el,i)=>{const locked=i>0&&!state.runtimes[i-1].completed;el.disabled=locked;el.title=locked?'Complete the previous chapter first':'';});
};
const originalReset=resetAll;
resetAll=function(){if(!confirm('Restart your 100-task journey and clear budget progress?'))return;academyStore.removeItem(CAMPUS_SAVE);originalReset();world.x=80;world.y=180;world.angle=0;world.speed=0;world.arrived=false;world.taskOpen=false;world.autopilot=false;world.destination=-1;world.route=[];updateJourneyUI()};
function showTravelMessage(message,good=false){let el=document.getElementById('travelAlert');el.textContent=message;el.classList.toggle('good',good)}
function updateJourneyUI(){
 const dest=targetIndex(),place=DISTRICTS[dest],done=isCurrentDone(),r=state.runtimes[state.currentLevelIdx],step=Math.min(10,r.stepsTaken.length+1),level=state.currentLevelIdx+1;
 document.getElementById('journeyTitle').textContent=`L${String(level).padStart(2,'0')} · ${tr(LEVELS[state.currentLevelIdx].topic,state.lang)}`;
 document.getElementById('journeySub').textContent=done?'Chapter completed. Review your award and next chapter.':`Task ${step}/10 — Your destination: ${place.name}. Stop your vehicle to interact.`;
 document.getElementById('journeyCount').textContent=`TASK ${String(tripStep()).padStart(2,'0')} / 100`;
 document.getElementById('journeyGear').textContent=world.autopilot?'AUTO DRIVING':Math.abs(world.speed)>1?Math.round(Math.abs(world.speed)*.32)+' km/h':world.arrived?'CHECKPOINT READY':'PARKED';
 document.getElementById('driveAuto').disabled=done||world.arrived;
 document.getElementById('driveTask').disabled=!(world.arrived||done||state.activeExam);
 document.getElementById('driveTask').textContent=world.taskOpen?'✓ TASK OPEN':'📋 R · INTERACT';
 document.getElementById('mapPlace').textContent=place.zone.toUpperCase();
 document.getElementById('journeyTaskGrid').classList.toggle('closed',!world.taskOpen);
}
function makeRoute(tx,ty){
 // The vehicle follows the road grid; every checkpoint is a road intersection.
 const xs=[250,650,1050,1450],ys=[180,480,780];
 const near=(v,ls)=>ls.reduce((a,b)=>Math.abs(v-a)<Math.abs(v-b)?v:a,ls[0]);
 let sx=near(world.x,xs),sy=near(world.y,ys);
 let result=[];
 if(Math.hypot(sx-world.x,sy-world.y)>10)result.push({x:sx,y:sy});
 if(Math.abs(sx-tx)>2)result.push({x:tx,y:sy});
 if(Math.abs(sy-ty)>2)result.push({x:tx,y:ty});
 if(!result.length)result=[{x:tx,y:ty}];
 return result;
}
function autoDrive(){if(isCurrentDone())return;const idx=targetIndex(),dest=DISTRICTS[idx];world.destination=idx;world.route=makeRoute(dest.x,dest.y);world.autopilot=true;world.arrived=false;world.taskOpen=false;showTravelMessage('GPS active · Follow the road. The car will stop at the checkpoint.');updateJourneyUI()}
function brakeCar(){world.autopilot=false;world.route=[];world.speed=0;showTravelMessage('Handbrake engaged · Vehicle stopped.');updateJourneyUI()}
function toggleMapZoom(){world.zoom=!world.zoom;document.getElementById('driveZoom').textContent=world.zoom?'🚙 FOLLOW CAR':'▦ OVERVIEW';showTravelMessage(world.zoom?'Overview map enabled. Press V for follow camera.':'Camera locked on your car.');}
function openTask(){if(!world.arrived&&!isCurrentDone()&&!state.activeExam)return;world.speed=0;world.autopilot=false;world.taskOpen=true;updateJourneyUI();document.getElementById('journeyTaskGrid').scrollIntoView({block:'start',behavior:'smooth'})}
const minVal=(a,b,c)=>Math.max(a,Math.min(b,c));
function carOnRoad(x,y){return [250,650,1050,1450].some(xx=>Math.abs(x-xx)<48)||[180,480,780].some(yy=>Math.abs(y-yy)<48)}
function stepWorld(dt){
 if(world.autopilot){
  const next=world.route[0];if(!next){world.autopilot=false;world.speed=0;world.arrived=true;showTravelMessage('✓ Arrived at '+DISTRICTS[targetIndex()].name+'. Parked. Open the task.',true);updateJourneyUI();return}
  const dx=next.x-world.x,dy=next.y-world.y,d=Math.hypot(dx,dy),sp=220;
  if(d<5){world.x=next.x;world.y=next.y;world.route.shift();}else{world.angle=Math.atan2(dy,dx);let k=Math.min(d,sp*dt);world.x+=dx/d*k;world.y+=dy/d*k;world.speed=sp}
 }else{
  let accelerate=(world.keys.w||world.keys.ArrowUp)?1:0,reverse=(world.keys.s||world.keys.ArrowDown)?1:0;
  const friction=world.keys[' ']?0.80:0.95;
  world.speed+=(accelerate*230-reverse*320)*dt;
  if(!accelerate&&!reverse)world.speed*=Math.pow(friction,dt*60);
  world.speed=minVal(-115,230,world.speed);
  let turn=(world.keys.d||world.keys.ArrowRight?1:0)-(world.keys.a||world.keys.ArrowLeft?1:0);
  if(turn&&Math.abs(world.speed)>3)world.angle+=turn*dt*2.4*Math.sign(world.speed);
  let nx=world.x+Math.cos(world.angle)*world.speed*dt,ny=world.y+Math.sin(world.angle)*world.speed*dt;
  if(nx>30&&nx<MAP_W-30&&ny>30&&ny<MAP_H-30&&carOnRoad(nx,ny)){world.x=nx;world.y=ny}else world.speed=0;
  const dest=DISTRICTS[targetIndex()];if(!isCurrentDone()&&!world.arrived&&Math.hypot(world.x-dest.x,world.y-dest.y)<35&&Math.abs(world.speed)<30){world.arrived=true;world.speed=0;showTravelMessage('✓ Parked at '+dest.name+'. Open your task.',true);updateJourneyUI()}
 }
 for(const c of world.traffic){c.x+=c.dir*c.rate*dt;if(c.x<70)c.x=1550;if(c.x>1570)c.x=100}
 world.frame+=dt;
}
function rect(x,y,w,h,fill,r=0){g2.fillStyle=fill;g2.beginPath();g2.roundRect(x,y,w,h,r);g2.fill()}
function drawCar(x,y,a,color,hero=false){g2.save();g2.translate(x,y);g2.rotate(a);
 g2.fillStyle='#061d1a44';g2.beginPath();g2.ellipse(3,5,hero?25:16,hero?13:9,0,0,7);g2.fill();
 rect(hero?-21:-13,hero?-11:-8,hero?42:26,hero?22:16,color,hero?8:5);
 rect(hero?-4:-3,hero?-9:-6,hero?15:10,hero?18:12,'#8bd2d5',3);
 rect(hero?-18:-12,hero?-12:-9,hero?9:6,hero?4:3,'#222e32',2);rect(hero?-18:-12,hero?8:6,hero?9:6,hero?4:3,'#222e32',2);
 rect(hero?14:9,hero?-8:-6,hero?5:3,hero?4:3,'#fff6b8',1);rect(hero?14:9,hero?4:3,hero?5:3,hero?4:3,'#fff6b8',1);
 rect(hero?-22:-14,hero?-8:-6,hero?4:3,hero?4:3,'#ec565a',1);rect(hero?-22:-14,hero?4:3,hero?4:3,hero?4:3,'#ec565a',1);
 if(hero){rect(-11,-9,5,18,'#0e5c4d',1);g2.fillStyle='#fff';g2.font='bold 8px Arial';g2.fillText('Š',-18,2)}g2.restore()}
function cameraTransform(){
 const w=mapCanvas.width,h=mapCanvas.height,base=Math.min(w/MAP_W,h/MAP_H);
 if(world.zoom)return {scale:base,cx:MAP_W/2,cy:MAP_H/2,screenX:w/2,screenY:h/2};
 const scale=1.65; // close chase camera, vehicle stays centered
 const ahead=world.autopilot?110:Math.min(115,45+Math.abs(world.speed)*.28);
 const cx=world.x+Math.cos(world.angle)*ahead;
 const cy=world.y+Math.sin(world.angle)*ahead;
 return {scale,cx,cy,screenX:w/2,screenY:h/2};
}
function hornAudio(){
 try{const AudioContext=window.AudioContext||window.webkitAudioContext;if(!AudioContext)return;
  const ctx=hornAudio.ctx||(hornAudio.ctx=new AudioContext());if(ctx.state==='suspended')ctx.resume();
  const now=ctx.currentTime,osc=ctx.createOscillator(),osc2=ctx.createOscillator(),gain=ctx.createGain();
  osc.type='sawtooth';osc.frequency.value=350;osc2.type='square';osc2.frequency.value=440;
  gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.045,now+.03);
  gain.gain.setValueAtTime(.045,now+.18);gain.gain.exponentialRampToValueAtTime(.0001,now+.34);
  osc.connect(gain);osc2.connect(gain);gain.connect(ctx.destination);osc.start(now);osc2.start(now);osc.stop(now+.36);osc2.stop(now+.36);
 }catch(e){console.warn('Horn audio unavailable:',e.message)}
}
let lastHorn=0;
function honk(){if(Date.now()-lastHorn<380)return;lastHorn=Date.now();hornAudio();showTravelMessage('📣 Honk! Keep pedestrians safe.');}
function localCoachReport(current){
 const steps=current.history||[];const bad=steps.filter(x=>x.wrongSpend>0||x.healthDelta<0||x.teamDelta<0);
 const good=steps.filter(x=>x.wrongSpend===0&&x.healthDelta>=0&&x.teamDelta>=0);
 const m=current.metrics;
 return 'OFFLINE LEADERSHIP COACH (rule-based, no AI)\n'+
 'CURRENT: '+(current.taskTitle||'')+' — '+(current.scenario||'')+'\n'+
 'DECISIONS REVIEWED: '+steps.length+' | constructive: '+good.length+' | risk-bearing: '+bad.length+'\n'+
 'STATUS: budget €'+m.budget+', health '+m.health+'%, team '+m.team+'%, warnings '+m.warnings+'.\n'+
 (bad.length?'MOST RECENT RISK: '+bad.at(-1).decision+'\n':'No risky recorded decisions in this level yet.\n')+
 (m.health<70?'PRIORITY: protect leader health and recovery.\n':'')+
 (m.team<70?'PRIORITY: consult the team and reduce workload pressure.\n':'')+
 (m.levelWrongSpend>0?'COST: review avoidable expenditure (€'+m.levelWrongSpend+').\n':'')+
 'NEXT: compare the choices against safety, people impact, policy verification and cost before deciding.\n'+
 'Training simulation only; not official Škoda policy.';
}
// Leader Hub says whether Claude is configured (assistant_mode "ai").
function setCoachAvailable(available){
 window.STA_SERVER_KEY_AVAILABLE=available;
 const el=document.getElementById('proxyStatus');
 el.textContent=available?'● AI coach ready (Claude via Leader Hub)':'● Built-in coach (AI is off on this server)';
 el.style.color=available?'var(--pos)':'var(--warn)';
}
async function requestCoach(){
 const panel=document.getElementById('coachPanel');
 const lvl=LEVELS[state.currentLevelIdx],rt=state.runtimes[state.currentLevelIdx];
 const node=lvl.nodes[rt.nodeId];
 const steps=rt.stepsTaken.map((a,i)=>({
   step:a.step||i+1,decision:tr(a.choiceObj,state.lang),
   healthDelta:a.healthDelta,teamDelta:a.teamDelta,
   wrongSpend:a.wrongSpend,budgetDelta:a.budgetDelta
 }));
 const current={
   level:lvl.num,topic:tr(lvl.topic,state.lang),
   taskNumber:Math.min(10,steps.length+1),
   scenario:node?tr(node.story,state.lang):'Level completed',
   taskTitle:node?tr(node.title,state.lang):'Level completed',
   availableChoices:node&&node.options?node.options.map((o,i)=>({option:String.fromCharCode(65+i),text:tr(o.label,state.lang)})):[],
   history:steps,
   metrics:{budget:state.budget,health:state.health,team:state.team,warnings:state.warnings,
    levelWrongSpend:rt.levelWrong,levelSavings:rt.levelSaved},
   location:DISTRICTS[targetIndex()]?.name||'Campus'
 };
 panel.hidden=false;
 if(!window.STA_SERVER_KEY_AVAILABLE){
   panel.textContent=localCoachReport(current)+'\n\nThe AI coach is off on this server, so this is the built-in coach.';panel.style.whiteSpace='pre-wrap';
   return;
 }
 panel.textContent='The AI coach is reviewing the current task and '+steps.length+' previous decisions…';
 try{
   const prompt='You are a supportive leadership training coach for a fictional Škoda onboarding game. '+
    'Use ONLY the supplied game state; do not claim access to real company HR policy. '+
    'Respond in '+(state.lang==='ar'?'Arabic':state.lang==='cz'?'Czech':'English')+
    '. Explain what is happening NOW, identify strengths/risks from actual past decisions, '+
    'and give 2-4 specific coaching suggestions. Do not invent actions or scores. '+
    'For an unanswered multiple-choice question, discuss trade-offs without claiming the player chose an option. '+
    'GAME STATE: '+JSON.stringify(current);
   const answer=await askCoach(prompt);
   panel.textContent='✨ AI COACH — Current task '+current.taskNumber+'/10\n\n'+answer;
   panel.style.whiteSpace='pre-wrap';
 }catch(err){
   panel.textContent='AI coach unavailable: '+err.message+'\n\n'+localCoachReport(current);
   panel.style.whiteSpace='pre-wrap';
 }
}
function drawCompass(){
 const target=DISTRICTS[targetIndex()],point=world.route.length&&world.autopilot?world.route[0]:target;
 const dx=point.x-world.x,dy=point.y-world.y,distance=Math.hypot(target.x-world.x,target.y-world.y);
 const bearing=Math.atan2(dy,dx);
 const dir=document.getElementById('navDirection');if(dir)dir.style.transform='rotate('+(world.zoom?bearing:bearing-world.angle-Math.PI/2)+'rad)';
 const info=document.getElementById('navNext'),dist=document.getElementById('navDistance');
 if(info)info.textContent=isCurrentDone()?'CHAPTER COMPLETE':target.name;
 if(dist)dist.textContent=isCurrentDone()?'Review your award':Math.round(distance)+' m · '+(world.arrived?'Press R to interact':'Follow the arrow');
}
function drawCampus(){if(!g2)return;const w=1200,h=690;g2.clearRect(0,0,w,h);g2.fillStyle='#91ba9f';g2.fillRect(0,0,w,h);g2.save();
 // Camera shows complete district or zoomed pursuit
 const camera=cameraTransform();const {scale}=camera;
 g2.translate(camera.screenX,camera.screenY);
 if(!world.zoom)g2.rotate(-world.angle-Math.PI/2);
 g2.scale(scale,scale);g2.translate(-camera.cx,-camera.cy);
 rect(0,0,MAP_W,MAP_H,'#91ba9f');
 // district landscaped blocks
 for(let y=0;y<MAP_H;y+=100)for(let x=0;x<MAP_W;x+=100){if((x+y)%300===0){g2.fillStyle='#ffffff12';g2.fillRect(x+10,y+10,60,30)}}
 // roads, sidewalks, lane markers
 for(let x of [250,650,1050,1450]){rect(x-58,0,116,MAP_H,'#acb8af');rect(x-42,0,84,MAP_H,'#344e56');for(let y=14;y<MAP_H;y+=86)rect(x-2,y,4,41,'#ece8c1')}
 for(let y of [180,480,780]){rect(0,y-58,MAP_W,116,'#acb8af');rect(0,y-42,MAP_W,84,'#344e56');for(let x=14;x<MAP_W;x+=86)rect(x,y-2,41,4,'#ece8c1')}
 // zebra crossings at intersections
 for(let x of [250,650,1050,1450])for(let y of [180,480,780]){for(let i=0;i<6;i++)rect(x-39+i*13,y-68,7,20,'#f5f7f0')}
 // structures around intersections, in off-road blocks
 const places=[
 ['HOME',70,45,115,72,'#e0cbb0','🏠'],['CAMPUS GATE',480,40,120,70,'#e0e5dd','🚧'],['HR OFFICE',830,47,150,76,'#b7d6cf','HR'],['SAFETY CENTER',1260,45,150,76,'#e5e9d5','HSE'],
 ['PRODUCTION',1210,290,173,110,'#c9d1cf','01'],['QUALITY LAB',840,282,150,125,'#d7e3de','QC'],['MY OFFICE',465,290,150,110,'#e2ddcd','ŠTA'],['TEAM HUB',70,290,127,103,'#f0d7b1','☕'],
 ['TRAINING',70,600,145,120,'#e8cdbb','ACA'],['DIGITAL',465,588,160,130,'#bed4e5','IT'],['FINANCE',840,590,160,128,'#e4d8bd','€'],['CAREER',1240,582,170,135,'#d3dac3','L&D']
 ];
 for(const [name,x,y,bw,bh,col,mark] of places){rect(x+8,y+12,bw,bh,'#223d3555',11);rect(x,y,bw,bh,col,10);rect(x+11,y+10,bw-22,10,'#ffffff77',4);rect(x+11,y+25,bw-22,bh-37,'#68877740',6);rect(x+bw-25,y+bh-27,14,14,'#2c5355',2);g2.fillStyle='#173c32';g2.font='bold 18px Arial';g2.textAlign='center';g2.fillText(mark,x+bw/2,y+bh/2+6);rect(x,y+bh+8,bw,28,'#0b342a',5);g2.fillStyle='#e7fff3';g2.font='bold 13px Arial';g2.fillText(name,x+bw/2,y+bh+27)}
 // trees parks, central planted areas
 for(let i=0;i<78;i++){let x=35+(i*179)%1610,y=28+(i*127)%900;if(carOnRoad(x,y))continue;g2.fillStyle='#2c7050';g2.beginPath();g2.arc(x,y,6+i%4,0,7);g2.fill();g2.fillStyle='#4aa66c';g2.beginPath();g2.arc(x-3,y-3,4+i%3,0,7);g2.fill()}
 // ambient walking characters near workplaces
 for(const c of world.peds){const x=c.x+Math.sin(world.frame*.65+c.phase)*17,y=c.y+Math.cos(world.frame*.5+c.phase)*11;if(carOnRoad(x,y))continue;g2.fillStyle='#f0c6a1';g2.beginPath();g2.arc(x,y-6,5,0,7);g2.fill();rect(x-5,y,10,15,c.col,3);rect(x-5,y+14,4,7,'#253b3a');rect(x+1,y+14,4,7,'#253b3a')}
 for(const c of world.traffic)drawCar(c.x,c.y,c.dir>0?0:Math.PI,c.col);
 // Route guidance, drawn in world-space without distorting road geometry.
 const target=DISTRICTS[targetIndex()];
 if(!isCurrentDone()){
  const path=world.autopilot&&world.route.length?world.route:[{x:target.x,y:target.y}];
  g2.beginPath();g2.moveTo(world.x,world.y);path.forEach(p=>g2.lineTo(p.x,p.y));
  g2.strokeStyle='rgba(117,255,164,.75)';g2.lineWidth=7;g2.setLineDash([17,14]);g2.stroke();g2.setLineDash([]);
 }
 if(!isCurrentDone()){
  const pulse=13+3*Math.sin(world.frame*5);g2.strokeStyle='#7cffb4';g2.lineWidth=5;g2.beginPath();g2.arc(target.x,target.y,pulse+12,0,7);g2.stroke();g2.fillStyle='#d5fff0';g2.beginPath();g2.arc(target.x,target.y,12,0,7);g2.fill();g2.fillStyle='#074f34';g2.font='bold 18px Arial';g2.textAlign='center';g2.fillText('!',target.x,target.y+6);
  const lab=target.name;g2.font='bold 13px Arial';let tw=g2.measureText(lab).width;rect(target.x-tw/2-12,target.y-58,tw+24,23,'#072d25',6);g2.fillStyle='#e8ffee';g2.fillText(lab,target.x,target.y-42)
 }
 drawCar(world.x,world.y,world.angle,'#65f6a0',true);
 g2.restore();drawCompass();}
let renderCounter=0;
function worldLoop(now){const dt=Math.min(.04,(now-(world.lastTime||now))/1000);world.lastTime=now;stepWorld(dt);drawCampus();if(++renderCounter%12===0)updateJourneyUI();requestAnimationFrame(worldLoop)}
window.addEventListener('keydown',e=>{
 if(e.target.matches('input,textarea,select')||e.ctrlKey||e.altKey||e.metaKey)return;
 const k=e.key.toLowerCase();if(e.repeat&&['r','h','g','v'].includes(k))return;
 if(k==='r'){e.preventDefault();openTask();return}
 if(k==='h'){e.preventDefault();honk();return}
 if(k==='g'){e.preventDefault();autoDrive();return}
 if(k==='v'){e.preventDefault();toggleMapZoom();return}
});
window.addEventListener('keydown',e=>{if(!['w','a','s','d',' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;if(e.target.matches('input,textarea,select'))return;world.keys[e.key]=true;if([' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))e.preventDefault();if(world.autopilot){world.autopilot=false;world.route=[]}});
window.addEventListener('keyup',e=>{world.keys[e.key]=false});window.addEventListener('blur',()=>{world.keys={};world.speed=0});
mapCanvas.addEventListener('click',e=>{if(isCurrentDone())return;const r=mapCanvas.getBoundingClientRect();const u=(e.clientX-r.left)/r.width*1200,v=(e.clientY-r.top)/r.height*690,camera=cameraTransform();const xx=camera.cx+(u-camera.screenX)/camera.scale,yy=camera.cy+(v-camera.screenY)/camera.scale;const p=DISTRICTS[targetIndex()];if(Math.hypot(xx-p.x,yy-p.y)<120)autoDrive()});
// No need for a server: all map graphics are procedural 2D canvas.

    // ---------------------------------------------------------------- Leader Hub
    // The game runs inside Leader Hub (#/academy). It uses the hub login, saves progress on the
    // hub server and follows the hub language. Opened alone, it sends you to the hub to sign in.
    const IN_HUB = window.parent !== window;
    const HUB_LANG = {en: 'en', cs: 'cz'};
    const academyStore = (() => {
      const KEYS = {sta_living_campus_v1: 'campus', sta_2d_field_missions_v1: 'field'};
      let data = {}, timer = null;
      function flush(keepalive = false) {
        clearTimeout(timer); timer = null;
        fetch('/api/academy/progress', {method: 'PUT', credentials: 'same-origin', keepalive,
          headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data)})
          .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status);
            if (IN_HUB) window.parent.postMessage({type: 'academy-progress'}, window.location.origin); })
          .catch(e => console.warn('Progress not saved:', e.message));
      }
      function later() { clearTimeout(timer); timer = setTimeout(flush, 400); }
      window.addEventListener('pagehide', () => { if (timer) flush(true); });
      return {
        async load() {
          const r = await fetch('/api/academy/progress', {credentials: 'same-origin'});
          if (!r.ok) throw new Error('HTTP ' + r.status);
          data = (await r.json()) || {};
        },
        getItem(key) { const v = data[KEYS[key]]; return v == null ? null : JSON.stringify(v); },
        setItem(key, value) { if (KEYS[key]) { data[KEYS[key]] = JSON.parse(value); later(); } },
        removeItem(key) { if (KEYS[key]) { delete data[KEYS[key]]; later(); } },
      };
    })();

    // Buttons call game functions through data-click / data-change (no inline script).
    const ACTIONS = new Set(['setLang', 'toggleArabic', 'toggleTheme', 'resetAll', 'autoDrive', 'brakeCar', 'toggleMapZoom',
      'openTask', 'honk', 'requestCoach', 'selectField', 'answerField', 'nextField', 'switchMode', 'setExamAnswer',
      'submitCrashExam', 'retryCurrentLevel', 'nextLevel', 'chooseOption']);
    function runAction(code) {
      const m = /^\s*(\w+)\((.*)\)\s*;?\s*$/.exec(code || '');
      if (!m || !ACTIONS.has(m[1]) || typeof window[m[1]] !== 'function') return;
      const args = m[2].trim() ? m[2].split(',').map(a => { a = a.trim(); return /^-?\d+$/.test(a) ? Number(a) : a.replace(/^['"]|['"]$/g, ''); }) : [];
      window[m[1]](...args);
    }
    document.addEventListener('click', e => { const el = e.target.closest('[data-click]'); if (el && !el.disabled) runAction(el.dataset.click); });
    document.addEventListener('change', e => { const el = e.target.closest('[data-change]'); if (el) runAction(el.dataset.change); });

    // In the hub the frame is as tall as the game, so only the hub page scrolls (no box with its own scrollbar).
    function reportHeight() {
      let last = 0;
      const app = document.getElementById('appRoot');
      const send = () => {
        const height = Math.ceil(app.getBoundingClientRect().bottom + window.scrollY + parseFloat(getComputedStyle(document.body).paddingBottom));
        if (Math.abs(height - last) < 2) return;
        last = height;
        window.parent.postMessage({type: 'academy-size', height}, window.location.origin);
      };
      new ResizeObserver(send).observe(app);
      send();
    }

    async function hubStart() {
      if (IN_HUB) { document.documentElement.classList.add('in-hub'); document.body.classList.add('in-hub'); reportHeight(); }
      const lang = HUB_LANG[new URLSearchParams(window.location.search).get('lang')];
      if (lang) state.lang = lang;
      let session = null;
      try {
        const r = await fetch('/api/session', {credentials: 'same-origin'});
        if (r.ok) session = await r.json();
      } catch (e) { /* handled below */ }
      if (!session) { window.top.location.href = '/web/'; return false; }
      setCoachAvailable(session.assistant_mode === 'ai');
      try { await academyStore.load(); } catch (e) { console.warn('Saved progress not loaded:', e.message); }
      return true;
    }
    window.addEventListener('message', e => {
      if (e.origin !== window.location.origin || e.source !== window.parent) return;
      if (e.data && e.data.type === 'lang' && HUB_LANG[e.data.lang]) setLang(HUB_LANG[e.data.lang]);
    });

    async function startAcademy() {
      if (!(await hubStart())) return;
      restoreField();
      loadJourney();
      world.arrived = false; world.taskOpen = isCurrentDone() || !!state.activeExam;
      requestAnimationFrame(worldLoop);
      render();
      renderField();
      switchMode('routine');
    }
    startAcademy();
