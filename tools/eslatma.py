"""Har kunlik dars eslatmasi. Token va ID faqat GitHub Secrets'dan olinadi, bu faylga yozilmaydi."""
import os, sys, json, datetime, urllib.request, urllib.error
APP = 'https://helpful-sprinkles-b84d01.netlify.app/'
XABARLAR = [
    "🌙 Salom! Bugungi ruscha darsga 10 daqiqa topasizmi? Boshlasangiz, davomi o'zi kelaveradi.",
    "🎧 Bugun «Eshit va ayt»dan boshlang: 10 ta gap, taxminan 5 daqiqa.",
    "🃏 Takrorlanadigan so'zlar kutib turibdi. Unutilmasidan oldin bir ko'rib chiqing.",
    "🎭 Bugun dialogda rol o'ynang. Ovoz chiqarib gapirish eng foydali mashq.",
    "📰 Bugungi matn qiziq. Bitta xatboshini o'qib ko'ring.",
    "🔥 Ketma-ket kunlaringizni uzmang: bugun bitta vazifa ham yetadi.",
    "✍️ Bugun 10 ta gapni ruschaga tarjima qilib ko'ring. Xato qilsangiz ham mayli, Claude tuzatadi.",
    "🗣 Bugun ruscha nechta gap aytdingiz? Hozir yana uchtasini ayting.",
    "☕ Choy damlanguncha 5 ta so'z takrorlasa bo'ladi. Boshladikmi?",
    "📕 Kitobdan bitta kichik bob o'qing, uxlashdan oldin ayni muddao.",
    "💬 Claude bilan 5 daqiqa ruscha suhbatlashing. U kutishdan charchamaydi.",
]
token, chat = os.environ.get('TELEGRAM_BOT_TOKEN', '').strip(), os.environ.get('TELEGRAM_CHAT_ID', '').strip()
kun = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=5)).date()
matn = XABARLAR[kun.toordinal() % len(XABARLAR)]
if not token or not chat:
    print("Token yoki ID hali qo'shilmagan, eslatma yuborilmadi."); sys.exit(0)
data = {'chat_id': chat, 'text': matn, 'reply_markup': {'inline_keyboard': [[{'text': '▶ Darsni boshlash', 'web_app': {'url': APP}}]]}}
req = urllib.request.Request(f'https://api.telegram.org/bot{token}/sendMessage', json.dumps(data).encode(), {'Content-Type': 'application/json'})
try:
    urllib.request.urlopen(req, timeout=30).read(); print('Yuborildi')
except urllib.error.HTTPError as e:
    print('Telegram xatosi:', e.code, json.loads(e.read()).get('description')); sys.exit(1)
except urllib.error.URLError:
    print("Telegramga ulanib bo'lmadi"); sys.exit(1)
