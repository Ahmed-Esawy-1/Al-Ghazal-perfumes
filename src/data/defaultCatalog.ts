import { CustomerReview, StoreSettings } from '../types/store';

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  brandName: 'El Ghazal',
  logoUrl: '',
  heroTitle: 'عطور أصلية تترك أثراً لا يُنسى في كل حضور',
  heroSubtitle:
    'أشهر العطور الشرقية والفرنسية والإماراتية الأصلية في السوق المصري، مع شحن سريع لجميع المحافظات والدفع عند الاستلام.',
  heroImageUrl: '/elghazal-logo.webp',
  heroPerfumeIds: [],
  whatsappNumber: '000000000000',
  phoneDisplay: '000000000000',
  email: 'aesawy995@gmail.com',
  address: 'القاهرة، مصر — التوصيل متاح لجميع المحافظات',
  workingHours: 'يومياً من 10 صباحاً حتى 11 مساءً',
  instagramUrl: '',
  facebookUrl: '',
  seoTitle: 'El Ghazal – متجر العطور الأصلية في مصر',
  seoDescription:
    'تسوق أشهر العطور الأصلية في السوق المصري مع شحن سريع لجميع المحافظات والدفع عند الاستلام.',
  seoKeywords: 'عطور في مصر, عطور أصلية مصر, الغزال للعطور',
  googleVerificationCode: '',
};

export const BRAND_FEATURES = [
  {
    index: '01',
    title: 'عطور أصلية 100% مضمونة المصدر',
    description:
      'نوفر لك أشهر العطور الأصلية بضمان الأصالة والباركود الكامل.',
  },
  {
    index: '02',
    title: 'شحن سريع لجميع محافظات مصر',
    description:
      'توصيل آمن وموثوق إلى القاهرة والجيزة والإسكندرية والدلتا والصعيد خلال 24 إلى 72 ساعة.',
  },
  {
    index: '03',
    title: 'تغليف هدايا فاخر',
    description:
      'تغليف أنيق ومميز يحافظ على زجاجة عطرك ويجعلها جاهزة للإهداء.',
  },
  {
    index: '04',
    title: 'استشارة عطرية مباشرة عبر واتساب',
    description:
      'فريق El Ghazal متاح لمساعدتك في اختيار العطر الأنسب لذوقك ومناسبتك وميزانيتك.',
  },
];

export const DEFAULT_CUSTOMER_REVIEWS: CustomerReview[] = [
  {
    id: 'sample-rev-1',
    authorName: 'كريم محمود',
    city: 'القاهرة',
    perfumeName: 'Dior Sauvage EDP',
    rating: 5,
    comment:
      'العطر أصلي وثباته ممتاز جداً معايا أكتر من 8 ساعات، والباركود مطابق تماماً. التوصيل وصل مدينة نصر في نفس اليوم تقريباً والتغليف شيك جداً.',
    isApproved: true,
    userId: 'guest',
  },
  {
    id: 'sample-rev-2',
    authorName: 'ياسمين طارق',
    city: 'الإسكندرية',
    perfumeName: 'Lattafa Khamrah',
    rating: 5,
    comment:
      'ريحة خمرة دافية وفخمة جداً للشتاء، والفوحان رائع بدون ما يكون مزعج. تاني مرة أطلب من المتجر والخدمة ثابتة ومحترمة.',
    isApproved: true,
    userId: 'guest',
  },
  {
    id: 'sample-rev-3',
    authorName: 'محمود الشناوي',
    city: 'الجيزة',
    perfumeName: 'Armaf Club de Nuit Intense Man',
    rating: 5,
    comment:
      'بعد أول ربع ساعة الريحة بتستقر وتبقى عالمية، وسعره مقارنة بالمكان التاني فرق واضح جداً. وصل الشيخ زايد في أقل من 24 ساعة.',
    isApproved: true,
    userId: 'guest',
  },
  {
    id: 'sample-rev-4',
    authorName: 'سارة عبد الرحمن',
    city: 'المنصورة',
    perfumeName: 'Lattafa Yara',
    rating: 4,
    comment:
      'عطر ناعم وأنثوي جداً ومناسب للاستخدام اليومي في الجامعة والشغل. الشحن وصل المنصورة في يومين والعلبة محكمة ومغلفة كويس.',
    isApproved: true,
    userId: 'guest',
  },
  {
    id: 'sample-rev-5',
    authorName: 'أحمد فؤاد',
    city: 'طنطا',
    perfumeName: 'Rasasi Hawas for Him',
    rating: 5,
    comment:
      'أفضل عطر صيفي جربته السنة دي، انتعاش وريحة نظيفة بتثبت على الملابس لآخر اليوم. أكيد مش آخر تعامل مع الغزال.',
    isApproved: true,
    userId: 'guest',
  },
  {
    id: 'sample-rev-6',
    authorName: 'نورهان حسام',
    city: 'المعادي',
    perfumeName: 'Baccarat Rouge 540',
    rating: 5,
    comment:
      'تحفة فنية بجد، كل اللي يشمها يسألني اسم البرفان إيه. تجربة الطلب كانت سهلة وسريعة والتوصيل منظم جداً.',
    isApproved: true,
    userId: 'guest',
  },
  {
    id: 'sample-rev-7',
    authorName: 'عمر خالد',
    city: 'الزقازيق',
    perfumeName: 'Bleu de Chanel EDP',
    rating: 4,
    comment:
      'عطر كلاسيكي أنيق ينفع لكل المناسبات والشغل الرسمي. التغليف ممتاز والأصالة مضمونة، كان نفسي بس يبقى في عينات أصغر متاحة دايماً.',
    isApproved: true,
    userId: 'guest',
  },
  {
    id: 'sample-rev-8',
    authorName: 'دينا مصطفى',
    city: 'أسيوط',
    perfumeName: 'Swiss Arabian Shaghaf Oud',
    rating: 5,
    comment:
      'العود مع الفانيليا مزيج راقي وثقيل للمناسبات والسهرات. فرحت إن الشحن للصعيد وصل بسرعة وبنفس السعر المعلن بدون أي مفاجآت.',
    isApproved: true,
    userId: 'guest',
  },
];
