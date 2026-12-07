// General health tips for the home hero (curated, non-diagnostic). Each one is shown once per visit, in a random order.
// Wording needs ziad's approval and a medical advertising check before go-live (Egypt rules). Not from an API.
export type TipIcon = 'drop' | 'pulse' | 'moon' | 'checkup';

export type HealthTip = {
  id: string;
  icon: TipIcon;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
};

export const HEALTH_TIPS: HealthTip[] = [
  {
    id: 'water',
    icon: 'drop',
    titleEn: 'Drink water through the day',
    titleAr: 'اشرب الماء على مدار اليوم',
    bodyEn: "Water supports many of the body's everyday functions. Keep a bottle nearby and sip through the day.",
    bodyAr: 'الماء يدعم كثيرًا من وظائف الجسم اليومية. احتفظ بزجاجة ماء قريبة منك.',
  },
  {
    id: 'walk',
    icon: 'pulse',
    titleEn: 'Walk a little every day',
    titleAr: 'امشِ قليلًا كل يوم',
    bodyEn: 'A short daily walk supports heart health and mood.',
    bodyAr: 'المشي القصير اليومي يدعم صحة القلب والمزاج.',
  },
  {
    id: 'sleep',
    icon: 'moon',
    titleEn: 'Keep a regular sleep time',
    titleAr: 'حافظ على موعد نوم ثابت',
    bodyEn: 'A steady bedtime and wake-up time helps your body keep a healthy rhythm.',
    bodyAr: 'موعد نوم واستيقاظ ثابت يساعد جسمك على الحفاظ على إيقاع صحي.',
  },
  {
    id: 'checkup',
    icon: 'checkup',
    titleEn: "Don't postpone routine check-ups",
    titleAr: 'لا تؤجل الفحوص الدورية',
    bodyEn: 'Regular check-ups help catch problems early. Ask your doctor which ones suit you.',
    bodyAr: 'الفحص المنتظم يساعد على اكتشاف المشكلات مبكرًا. اسأل طبيبك عن الفحوص المناسبة لك.',
  },
];
