import { Link } from 'react-router-dom'
import { useLanguage } from '../context/AppContext'

const documents = {
  terms: {
    en: {
      eyebrow: 'PLEASE READ BEFORE USING THE SERVICE',
      title: 'Terms of Service',
      intro: 'These Terms govern your access to and use of Hentai Kabar. By creating an account or using the website, you agree to these Terms.',
      sections: [
        ['1. Eligibility and accounts', 'This service is intended only for adults aged 18 or older. By using it, you confirm that you are at least 18 and that accessing the service is lawful where you live. Keep your login details secure. You are responsible for activity carried out through your account. Do not create an account using another person’s identity or share access in a way that breaches these Terms.'],
        ['2. Content and availability', 'Hentai Kabar provides a catalogue and links or playback access to movies and series. Titles, descriptions, video quality, subtitles, playback and availability may change or be removed. We do not guarantee uninterrupted or error-free access. You must not copy, redistribute, publicly display, sell, or otherwise exploit content unless you have the rights or permission to do so.'],
        ['3. Free access, Coins and VIP', 'Some features may be free, while selected quality options or downloads may require Coins or an active VIP membership. The applicable price, benefits and duration are shown on the website at the time of purchase. A successful payment submission is not itself a credit: top-ups remain pending until reviewed and approved by an administrator. Do not submit false or altered payment receipts.'],
        ['4. Coins and access unlocks', 'Coins are website credits and are not cash, transferable money, or a bank balance. Coins may be used only for the features shown on Hentai Kabar. Unless a specific offer says otherwise, Coins cannot be transferred or exchanged for cash. If a title or feature is unavailable, contact support before making another purchase.'],
        ['5. VIP membership and expiry', 'VIP benefits are available only for the purchased period and end when the membership expires, unless renewed. Expiry removes VIP-only benefits; it does not automatically reverse a separate content unlock already purchased with Coins, where that unlock remains available on the service. Benefits may vary by title and technical availability.'],
        ['6. Payments, cancellations and refunds', 'Payments are reviewed manually. Keep your receipt and contact us if a payment is not reflected. Refund requests may be considered individually; approval is not automatic and depends on the circumstances, payment status, and whether the purchased benefit has been used or delivered. Contact support before assuming a refund is available. Any refund required by applicable law will be handled in accordance with that law.'],
        ['7. Acceptable use', 'You must not interfere with the website, attempt unauthorized access, bypass account or payment controls, upload malicious files, abuse other users, or use the service for unlawful purposes. We may suspend or restrict accounts involved in fraud, abuse, security threats, or material breaches of these Terms.'],
        ['8. Intellectual property and reports', 'The Hentai Kabar name, website design, software and original materials are protected by applicable intellectual-property laws. Rights in third-party titles remain with their respective owners. If you believe material available through the service infringes your rights, contact us with the relevant URL and information showing your rights so we can review the report.'],
        ['9. Changes and termination', 'We may update these Terms or change parts of the service for operational, legal or security reasons. The latest version will be posted on this page with its effective date. We may suspend access where reasonably necessary to protect users or the service.'],
        ['10. Disclaimers and contact', 'The service is provided on an “as available” basis to the extent permitted by law. Nothing in these Terms limits rights that cannot legally be excluded. For account, payment, refund or rights-related questions, contact @cherrymika8 or hentaikabar@gmail.com.']
      ]
    },
    mm: {
      eyebrow: 'ဝန်ဆောင်မှုအသုံးမပြုမီ ဖတ်ရှုပါ',
      title: 'အသုံးပြုမှု စည်းမျဉ်းများ',
      intro: 'ဤစည်းမျဉ်းများသည် Hentai Kabar ဝက်ဘ်ဆိုက်ကို ဝင်ရောက်အသုံးပြုခြင်းနှင့် သက်ဆိုင်ပါသည်။ အကောင့်ဖွင့်ခြင်း သို့မဟုတ် ဝန်ဆောင်မှုအသုံးပြုခြင်းဖြင့် ဤစည်းမျဉ်းများကို သဘောတူသည်ဟု သတ်မှတ်ပါသည်။',
      sections: [
        ['၁။ အသက်ကန့်သတ်ချက်နှင့် အကောင့်', 'ဤဝန်ဆောင်မှုသည် အသက် ၁၈ နှစ်နှင့်အထက် လူကြီးများအတွက်သာ ဖြစ်သည်။ အသုံးပြုသူသည် အသက် ၁၈ နှစ်ပြည့်ပြီး မိမိနေထိုင်ရာဒေသ၏ ဥပဒေအရ အသုံးပြုခွင့်ရှိကြောင်း အတည်ပြုရမည်။ Login အချက်အလက်များကို လုံခြုံစွာထိန်းသိမ်းရန်နှင့် မိမိအကောင့်မှ လုပ်ဆောင်မှုများအတွက် တာဝန်ယူရန် လိုအပ်သည်။'],
        ['၂။ အကြောင်းအရာနှင့် ရရှိနိုင်မှု', 'Hentai Kabar တွင် ရုပ်ရှင်နှင့် ဇာတ်လမ်းတွဲများကို စုစည်းဖော်ပြပြီး ကြည့်ရှုနိုင်ရန် လင့်ခ် သို့မဟုတ် Player ဝန်ဆောင်မှုများ ပေးထားသည်။ ခေါင်းစဉ်၊ ဖော်ပြချက်၊ ရုပ်ထွက်အရည်အသွေးနှင့် ရရှိနိုင်မှုတို့သည် ပြောင်းလဲနိုင်သည်။ ခွင့်ပြုချက်မရှိဘဲ အကြောင်းအရာများကို ကူးယူခြင်း၊ ပြန်လည်ဖြန့်ဝေခြင်း၊ ရောင်းချခြင်း သို့မဟုတ် အခြားနည်းဖြင့် အသုံးချခြင်း မပြုရ။'],
        ['၃။ Free၊ Coin နှင့် VIP', 'အချို့ဝန်ဆောင်မှုများကို အခမဲ့အသုံးပြုနိုင်ပြီး အချို့သော ရုပ်ထွက်အရည်အသွေး သို့မဟုတ် Download လုပ်ဆောင်ချက်များအတွက် Coin သို့မဟုတ် VIP လိုအပ်နိုင်သည်။ ဝယ်ယူချိန်တွင် ပြသထားသော ဈေးနှုန်း၊ အကျိုးခံစားခွင့်နှင့် သက်တမ်းကိုသာ အတည်ယူရမည်။ ငွေလွှဲအထောက်အထား တင်သွင်းရုံဖြင့် Coin/VIP ချက်ချင်းမရရှိဘဲ Admin မှ စစ်ဆေးအတည်ပြုပြီးမှသာ ရရှိမည်။ အထောက်အထားအတု မတင်ရ။'],
        ['၄။ Coin နှင့် Unlock', 'Coin သည် ဝက်ဘ်ဆိုက်အတွင်း အသုံးပြုရန်သာဖြစ်သော Credit ဖြစ်ပြီး ငွေသား သို့မဟုတ် ဘဏ်လက်ကျန်ငွေ မဟုတ်ပါ။ ဝက်ဘ်ဆိုက်တွင် ဖော်ပြထားသော လုပ်ဆောင်ချက်များအတွက်သာ အသုံးပြုနိုင်ပြီး သီးခြားသတ်မှတ်ချက်မရှိလျှင် အခြားအကောင့်သို့ လွှဲပြောင်းခြင်း သို့မဟုတ် ငွေသားပြန်လဲခြင်း မပြုနိုင်ပါ။'],
        ['၅။ VIP သက်တမ်း', 'VIP အကျိုးခံစားခွင့်များသည် ဝယ်ယူထားသော သက်တမ်းအတွင်းသာ အသုံးပြုနိုင်ပြီး သက်တမ်းကုန်ဆုံးပါက VIP သီးသန့်အခွင့်အရေးများ ရပ်ဆိုင်းမည်။ Coin ဖြင့် သီးခြားဝယ်ယူပြီးသား Content Unlock သည် ဝန်ဆောင်မှုတွင် ဆက်လက်ရရှိနိုင်သရွေ့ VIP သက်တမ်းကုန်ခြင်းကြောင့် အလိုအလျောက် ပြန်ပယ်ဖျက်မည်မဟုတ်ပါ။'],
        ['၆။ ငွေပေးချေမှုနှင့် Refund', 'ငွေပေးချေမှုများကို Admin မှ ကိုယ်တိုင်စစ်ဆေးအတည်ပြုသည်။ ငွေလွှဲအထောက်အထားကို သိမ်းဆည်းထားပါ။ Refund တောင်းဆိုမှုများကို အခြေအနေတစ်ခုချင်းအလိုက် စိစစ်နိုင်သော်လည်း အလိုအလျောက် အတည်ပြုမည်မဟုတ်ပါ။ ငွေပေးချေမှုအခြေအနေနှင့် ဝယ်ယူထားသောအကျိုးခံစားခွင့်ကို အသုံးပြုပြီး/မပြီး စသည့်အချက်များအပေါ် မူတည်သည်။ Refund အတွက် Support သို့ ဆက်သွယ်ပါ။ သက်ဆိုင်ရာဥပဒေအရ မဖြစ်မနေပြန်အမ်းရမည့်အခြေအနေများကို ဥပဒေနှင့်အညီ ဆောင်ရွက်မည်။'],
        ['၇။ တားမြစ်ထားသော အသုံးပြုမှု', 'ဝက်ဘ်ဆိုက်ကို နှောင့်ယှက်ခြင်း၊ ခွင့်ပြုချက်မရှိဘဲ ဝင်ရောက်ရန်ကြိုးစားခြင်း၊ Account/Payment စနစ်ကို ကျော်လွှားခြင်း၊ အန္တရာယ်ရှိသောဖိုင်တင်ခြင်းနှင့် ဥပဒေမဲ့အသုံးပြုခြင်းတို့ကို မပြုရ။ လိမ်လည်မှု၊ အလွဲသုံးစားမှု သို့မဟုတ် စည်းမျဉ်းချိုးဖောက်မှုရှိပါက အကောင့်ကို ကန့်သတ်/ရပ်ဆိုင်းနိုင်သည်။'],
        ['၈။ မူပိုင်ခွင့်', 'Hentai Kabar ၏ အမည်၊ ဒီဇိုင်း၊ Software နှင့် ကိုယ်ပိုင်ဖန်တီးထားသော အကြောင်းအရာများကို သက်ဆိုင်ရာဥပဒေများက ကာကွယ်ထားသည်။ Third-party Content များ၏ မူပိုင်ခွင့်သည် သက်ဆိုင်ရာပိုင်ရှင်များထံတွင်သာ ရှိသည်။ မူပိုင်ခွင့်ချိုးဖောက်မှုရှိသည်ဟု ယူဆပါက သက်ဆိုင်ရာ URL နှင့် အထောက်အထားများကို ပေးပို့ဆက်သွယ်နိုင်သည်။'],
        ['၉။ စည်းမျဉ်းပြင်ဆင်ခြင်း', 'လုပ်ငန်းလည်ပတ်မှု၊ ဥပဒေ သို့မဟုတ် လုံခြုံရေးလိုအပ်ချက်များအရ ဤစည်းမျဉ်းများနှင့် ဝန်ဆောင်မှုကို ပြင်ဆင်နိုင်သည်။ နောက်ဆုံးပြင်ဆင်ထားသော စည်းမျဉ်းများကို ဤစာမျက်နှာတွင် ဖော်ပြမည်။'],
        ['၁၀။ ဆက်သွယ်ရန်', 'အကောင့်၊ ငွေပေးချေမှု၊ Refund သို့မဟုတ် မူပိုင်ခွင့်ဆိုင်ရာ မေးမြန်းမှုများအတွက် @cherrymika8 သို့မဟုတ် hentaikabar@gmail.com ကို ဆက်သွယ်ပါ။ ဤစာမျက်နှာသည် အထွေထွေဝန်ဆောင်မှုစည်းမျဉ်း မူကြမ်းဖြစ်ပြီး သက်ဆိုင်ရာဥပဒေအကြံပေး၏ စစ်ဆေးမှုကို အစားမထိုးပါ။']
      ]
    }
  },
  privacy: {
    en: {
      eyebrow: 'YOUR INFORMATION AND HOW IT IS USED',
      title: 'Privacy Policy',
      intro: 'This Policy explains what information Hentai Kabar handles when you use the website and how it is used to operate and protect the service.',
      sections: [
        ['1. Information we handle', 'When you create or use an account, we may process your email address, account identifier and authentication information through our authentication provider. The website also stores service-related profile information such as Coin balance, VIP expiry and check-in status.'],
        ['2. Activity and submissions', 'To provide requested features, we process information you submit or create, including watchlist entries, movie or series requests, top-up package details, payment receipt images and related request status. Receipt images are uploaded to the website storage for payment review. Please avoid including unrelated sensitive information in messages or receipts.'],
        ['3. How information is used', 'Information is used to create and secure accounts, provide streaming and membership features, maintain Coin and VIP records, review payments, respond to content requests, provide support, prevent fraud and maintain the website. We do not describe this information as being used for advertising profiling.'],
        ['4. Service providers', 'The website relies on trusted third-party service providers to support account access, data storage, file handling and website delivery. These providers may process limited information as necessary to provide their services and under their own terms and privacy policies. External content or links may have separate privacy practices.'],
        ['5. Sharing and disclosure', 'We do not sell your personal information. Information may be accessible to authorized site administrators when needed to review top-ups, manage accounts, respond to requests or investigate abuse. We may disclose information where required by law or reasonably necessary to protect users, the service or legal rights.'],
        ['6. Retention and security', 'We keep account and transaction-related records for as long as reasonably necessary to operate the service, resolve disputes, meet legal obligations and protect against fraud. We use access controls and service-provider security features, but no internet transmission or storage system can be guaranteed completely secure.'],
        ['7. Your choices and requests', 'You may stop using the website and contact us to ask about access, correction or deletion of information associated with your account. Some records may need to be retained for legitimate operational, security or legal reasons. We may need to verify that a request comes from the account holder.'],
        ['8. Adults only', 'Hentai Kabar is intended for adults aged 18 or older. We do not knowingly invite anyone under 18 to create an account or use the service. If you believe a minor has provided personal information, contact us so we can review it.'],
        ['9. Policy changes and contact', 'We may update this Policy as the website changes. The latest version will be posted here. For privacy questions or data requests, contact @cherrymika8 or hentaikabar@gmail.com.']
      ]
    },
    mm: {
      eyebrow: 'သင့်အချက်အလက်များကို မည်သို့အသုံးပြုသည်',
      title: 'ကိုယ်ရေးအချက်အလက် မူဝါဒ',
      intro: 'ဤမူဝါဒတွင် Hentai Kabar ကို အသုံးပြုသည့်အခါ မည်သည့်အချက်အလက်များကို ကိုင်တွယ်သိမ်းဆည်းပြီး ဝန်ဆောင်မှုအတွက် မည်သို့အသုံးပြုသည်ကို ရှင်းပြထားသည်။',
      sections: [
        ['၁။ ကိုင်တွယ်သည့် အချက်အလက်များ', 'အကောင့်ဖွင့်ခြင်းနှင့် အသုံးပြုခြင်းအတွက် Email၊ Account ID နှင့် Authentication ဆိုင်ရာအချက်အလက်များကို ဝန်ဆောင်မှုပေးသူမှတစ်ဆင့် ကိုင်တွယ်နိုင်သည်။ ထို့အပြင် Coin လက်ကျန်၊ VIP သက်တမ်းကုန်ဆုံးရက်နှင့် နေ့စဉ် Check-in အခြေအနေကဲ့သို့သော Profile အချက်အလက်များကို သိမ်းဆည်းသည်။'],
        ['၂။ အသုံးပြုမှုနှင့် တင်သွင်းချက်များ', 'Watchlist၊ ရုပ်ရှင်/ဇာတ်လမ်းတွဲ တောင်းဆိုချက်များ၊ Top-up Package အသေးစိတ်၊ ငွေလွှဲပြေစာပုံနှင့် တောင်းဆိုမှုအခြေအနေတို့ကို သက်ဆိုင်ရာလုပ်ဆောင်ချက်များအတွက် ကိုင်တွယ်သည်။ ငွေလွှဲပြေစာပုံများကို Admin စစ်ဆေးရန် Website Storage တွင် သိမ်းဆည်းသည်။ မသက်ဆိုင်သော ကိုယ်ရေးအချက်အလက်များကို မတင်သွင်းပါနှင့်။'],
        ['၃။ အချက်အလက်အသုံးပြုပုံ', 'အကောင့်ဖွင့်ခြင်းနှင့် လုံခြုံရေး၊ Streaming နှင့် Membership ဝန်ဆောင်မှုပေးခြင်း၊ Coin/VIP စာရင်းထိန်းသိမ်းခြင်း၊ ငွေပေးချေမှုစစ်ဆေးခြင်း၊ Content Request များကို ဖြေရှင်းခြင်း၊ Support ပေးခြင်းနှင့် လိမ်လည်မှုကာကွယ်ခြင်းတို့အတွက် အသုံးပြုသည်။'],
        ['၄။ Third-party ဝန်ဆောင်မှုပေးသူများ', 'Website ၏ အကောင့်ဝင်ရောက်မှု၊ အချက်အလက်သိမ်းဆည်းမှု၊ ဖိုင်များကိုင်တွယ်မှုနှင့် Website ဝန်ဆောင်မှုပေးမှုတို့အတွက် ပြင်ပဝန်ဆောင်မှုပေးသူများကို အသုံးပြုနိုင်သည်။ ၎င်းတို့သည် မိမိတို့၏ ဝန်ဆောင်မှုအတွက် လိုအပ်သော အချက်အလက်များကိုသာ ကိုင်တွယ်နိုင်ပြီး ကိုယ်ပိုင်စည်းမျဉ်းနှင့် ကိုယ်ရေးအချက်အလက်မူဝါဒများလည်း သက်ဆိုင်နိုင်သည်။'],
        ['၅။ အချက်အလက်မျှဝေခြင်း', 'သင့်ကိုယ်ရေးအချက်အလက်များကို ရောင်းချခြင်း မပြုပါ။ Top-up စစ်ဆေးခြင်း၊ Account စီမံခြင်း၊ Request ဖြေရှင်းခြင်းနှင့် အလွဲသုံးစားမှု စုံစမ်းခြင်းတို့အတွက် လိုအပ်သည့်အခါ ခွင့်ပြုထားသော Admin များက ကြည့်ရှုနိုင်သည်။ ဥပဒေအရလိုအပ်ပါက သို့မဟုတ် ဝန်ဆောင်မှုနှင့် အသုံးပြုသူများကို ကာကွယ်ရန် လိုအပ်ပါက ထုတ်ဖော်နိုင်သည်။'],
        ['၆။ သိမ်းဆည်းကာကွယ်မှု', 'ဝန်ဆောင်မှုပေးရန်၊ အငြင်းပွားမှုဖြေရှင်းရန်၊ ဥပဒေဆိုင်ရာတာဝန်များနှင့် လုံခြုံရေးလိုအပ်ချက်များအတွက် လိုအပ်သမျှကာလအတွင်း အကောင့်နှင့် ငွေပေးချေမှုမှတ်တမ်းများကို သိမ်းဆည်းနိုင်သည်။ လုံခြုံရေးစနစ်များ အသုံးပြုထားသော်လည်း အင်တာနက်ပေါ်ရှိ သိမ်းဆည်းမှုနှင့် ပေးပို့မှုကို ၁၀၀% လုံခြုံကြောင်း အာမမခံနိုင်ပါ။'],
        ['၇။ အသုံးပြုသူ၏ ရွေးချယ်ခွင့်', 'Website အသုံးပြုမှုကို ရပ်တန့်နိုင်ပြီး မိမိအကောင့်နှင့်သက်ဆိုင်သော အချက်အလက်များကို ကြည့်ရှုခြင်း၊ ပြင်ဆင်ခြင်း သို့မဟုတ် ဖျက်ပေးရန် ဆက်သွယ်တောင်းဆိုနိုင်သည်။ လုပ်ငန်းလည်ပတ်မှု၊ လုံခြုံရေး သို့မဟုတ် ဥပဒေအရ လိုအပ်သော မှတ်တမ်းအချို့ကို ဆက်လက်သိမ်းဆည်းရန် လိုနိုင်သည်။'],
        ['၈။ အသက် ၁၈ နှစ်အထက်သာ', 'Hentai Kabar သည် အသက် ၁၈ နှစ်နှင့်အထက် လူကြီးများအတွက်သာ ဖြစ်သည်။ အသက်မပြည့်သေးသူများကို အကောင့်ဖွင့်ရန် သို့မဟုတ် ဝန်ဆောင်မှုအသုံးပြုရန် ရည်ရွယ်ထားခြင်း မရှိပါ။ အသက်မပြည့်သူတစ်ဦးက ကိုယ်ရေးအချက်အလက် ပေးထားသည်ဟု ယူဆပါက ဆက်သွယ်အကြောင်းကြားပါ။'],
        ['၉။ ပြင်ဆင်မှုနှင့် ဆက်သွယ်ရန်', 'Website ပြောင်းလဲမှုများနှင့်အညီ ဤမူဝါဒကို ပြင်ဆင်နိုင်ပြီး နောက်ဆုံးမူကို ဤစာမျက်နှာတွင် ဖော်ပြမည်။ Privacy နှင့် Data တောင်းဆိုမှုများအတွက် @cherrymika8 သို့မဟုတ် hentaikabar@gmail.com ကို ဆက်သွယ်ပါ။']
      ]
    }
  }
}

export default function LegalPage({ type }) {
  const { language } = useLanguage()
  const doc = documents[type] || documents.terms
  const content = doc[language === 'mm' ? 'mm' : 'en']
  return (
    <main className="premium-page mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <Link to="/" className="text-xs font-bold text-pink-300 hover:text-pink-200">← {language === 'mm' ? 'ပင်မစာမျက်နှာသို့' : 'Back to home'}</Link>
      <header className="mt-5 rounded-3xl border border-white/10 bg-gradient-to-br from-[#211321] via-[#17141f] to-[#15131b] p-6 sm:p-9">
        <p className="premium-eyebrow">{content.eyebrow}</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-white sm:text-4xl">{content.title}</h1>
        <p className="mt-4 max-w-3xl text-sm leading-7 text-gray-300">{content.intro}</p>
        <p className="mt-4 text-[10px] text-gray-500">{language === 'mm' ? 'နောက်ဆုံးပြင်ဆင်သည့်ရက် — ၂၀၂၆ ဒီဇင်ဘာ ၉' : 'Last updated: December 9, 2026'}</p>
      </header>
      <article className="mt-5 space-y-3">
        {content.sections.map(([heading, body]) => (
          <section key={heading} className="rounded-2xl border border-white/10 bg-card p-5 sm:p-6">
            <h2 className="text-sm font-extrabold text-white sm:text-base">{heading}</h2>
            <p className="mt-3 whitespace-pre-line text-xs leading-7 text-gray-300 sm:text-sm">{body}</p>
          </section>
        ))}
      </article>
      <footer className="mt-6 rounded-2xl border border-pink/20 bg-pink/5 p-5 text-xs leading-6 text-gray-300">
        <p className="font-bold text-white">{language === 'mm' ? 'ဆက်သွယ်ရန်' : 'Contact'}</p>
        <p className="mt-1">Telegram: @cherrymika8</p>
        <p className="mt-1">Email: hentaikabar@gmail.com</p>
        <p className="mt-3"><Link to="/terms" className="text-pink-300 underline">{language === 'mm' ? 'အသုံးပြုမှု စည်းမျဉ်းများ' : 'Terms of Service'}</Link> · <Link to="/privacy" className="text-pink-300 underline">{language === 'mm' ? 'ကိုယ်ရေးအချက်အလက် မူဝါဒ' : 'Privacy Policy'}</Link></p>
        <p className="mt-3 text-[10px] text-gray-500">{language === 'mm' ? 'ဤစာမျက်နှာများသည် Website မူဝါဒ မူကြမ်းဖြစ်သည်။ အမှန်တကယ် လုပ်ငန်းဆောင်ရွက်ပုံနှင့် သက်ဆိုင်ရာဥပဒေများအလိုက် မထုတ်ပြန်မီ စစ်ဆေးအတည်ပြုပါ။' : 'These pages are operational policy drafts. Review them against your actual business practices and applicable local law before treating them as legal advice.'}</p>
      </footer>
    </main>
  )
}
