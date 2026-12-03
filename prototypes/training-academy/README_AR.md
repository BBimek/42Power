# Škoda Training Academy V11 — Cloudflare Error 1010 Fix

## سبب المشكلة

V10 استخدمت urllib الافتراضي اللي بيبعت User-Agent: Python-urllib/x. Cloudflare ممكن ترفض التوقيع ده بـ HTTP 403 / Error 1010. V11 تضيف User-Agent واضح للعبة في server.py وفي test_groq.py. ما غيرناش اللعبة ولا الموديلات ولا المهمات.

## Linux

1. افتح Terminal داخل المجلد.
2. شغّل: `bash START_GAME_LINUX.sh`
3. حط مفتاح Groq في اللعبة واضغط TEST GROQ KEY.
4. للتشخيص المستقل: `bash TEST_GROQ_LINUX.sh`

## لو 1010 مستمرة

التغيير ده يعالج سبب محتمل ومثبت في أسلوب عمل urllib، لكنه مش ضمان لأن Cloudflare ممكن ترفض عميل HTTP لأسباب تانية. ساعتها محتاج مراجعة Groq Support مع Cloudflare Ray ID إن وجد، أو تجربة عميل رسمي مدعوم. لا تشارك المفتاح في أي محادثة أو لقطة شاشة.

Cloudflare documentation: https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1010/
