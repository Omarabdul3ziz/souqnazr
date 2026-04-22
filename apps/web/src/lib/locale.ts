export type Locale = 'ar' | 'en';
export const LOCALES: Locale[] = ['ar', 'en'];
export const DEFAULT_LOCALE: Locale = 'ar';

export function isLocale(v: unknown): v is Locale {
  return v === 'ar' || v === 'en';
}

export function dirFor(locale: Locale): 'rtl' | 'ltr' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

type MessageKey =
  | 'brand'
  | 'nav.home'
  | 'nav.products'
  | 'nav.cart'
  | 'nav.me'
  | 'nav.seller'
  | 'nav.signIn'
  | 'nav.signUp'
  | 'nav.signOut'
  | 'home.title'
  | 'home.subtitle'
  | 'home.browse'
  | 'home.featured'
  | 'product.price'
  | 'product.stock'
  | 'product.addToCart'
  | 'product.outOfStock'
  | 'product.similar'
  | 'product.fbt'
  | 'product.pendingModeration'
  | 'cart.title'
  | 'cart.empty'
  | 'cart.total'
  | 'cart.subtotal'
  | 'cart.shipping'
  | 'cart.checkout'
  | 'cart.quantity'
  | 'cart.remove'
  | 'checkout.title'
  | 'checkout.governorate'
  | 'checkout.paymentMethod'
  | 'checkout.cod'
  | 'checkout.online'
  | 'checkout.place'
  | 'checkout.success'
  | 'checkout.orderId'
  | 'checkout.continueShopping'
  | 'auth.register'
  | 'auth.login'
  | 'auth.email'
  | 'auth.password'
  | 'auth.submit'
  | 'auth.havingAccount'
  | 'auth.noAccount'
  | 'auth.haveAccount'
  | 'me.title'
  | 'me.locale'
  | 'me.save'
  | 'me.signedInAs'
  | 'me.guest'
  | 'seller.dashboard'
  | 'seller.subscription'
  | 'seller.chooseTier'
  | 'seller.activate'
  | 'seller.activeTier'
  | 'seller.createProduct'
  | 'seller.myProducts'
  | 'seller.myOrders'
  | 'seller.brand'
  | 'seller.shape'
  | 'seller.material'
  | 'seller.color'
  | 'seller.gender'
  | 'seller.price'
  | 'seller.stock'
  | 'seller.nameAr'
  | 'seller.nameEn'
  | 'seller.descAr'
  | 'seller.descEn'
  | 'seller.submit'
  | 'seller.readyToShip'
  | 'seller.governorate'
  | 'seller.street'
  | 'seller.buyerName'
  | 'seller.phone'
  | 'seller.shipAction'
  | 'seller.noOrders'
  | 'seller.noProducts'
  | 'common.backHome'
  | 'common.loading'
  | 'common.language';

const AR: Record<MessageKey, string> = {
  brand: 'سوق نظر',
  'nav.home': 'الرئيسية',
  'nav.products': 'المنتجات',
  'nav.cart': 'السلة',
  'nav.me': 'حسابي',
  'nav.seller': 'لوحة البائع',
  'nav.signIn': 'تسجيل الدخول',
  'nav.signUp': 'إنشاء حساب',
  'nav.signOut': 'تسجيل الخروج',
  'home.title': 'نظارات لكل إطلالة',
  'home.subtitle': 'تسوق من متاجر النظارات في مصر',
  'home.browse': 'تصفح المنتجات',
  'home.featured': 'منتجات مختارة',
  'product.price': 'السعر',
  'product.stock': 'المخزون',
  'product.addToCart': 'أضف إلى السلة',
  'product.outOfStock': 'غير متوفر',
  'product.similar': 'منتجات مشابهة',
  'product.fbt': 'عادةً ما يُشترى معًا',
  'product.pendingModeration': 'قيد المراجعة',
  'cart.title': 'سلة التسوق',
  'cart.empty': 'سلتك فارغة',
  'cart.total': 'الإجمالي',
  'cart.subtotal': 'المجموع الفرعي',
  'cart.shipping': 'الشحن',
  'cart.checkout': 'إتمام الطلب',
  'cart.quantity': 'الكمية',
  'cart.remove': 'إزالة',
  'checkout.title': 'إتمام الطلب',
  'checkout.governorate': 'المحافظة',
  'checkout.paymentMethod': 'طريقة الدفع',
  'checkout.cod': 'الدفع عند الاستلام',
  'checkout.online': 'الدفع أونلاين',
  'checkout.place': 'تأكيد الطلب',
  'checkout.success': 'تم استلام طلبك',
  'checkout.orderId': 'رقم الطلب',
  'checkout.continueShopping': 'متابعة التسوق',
  'auth.register': 'إنشاء حساب',
  'auth.login': 'تسجيل الدخول',
  'auth.email': 'البريد الإلكتروني',
  'auth.password': 'كلمة المرور',
  'auth.submit': 'متابعة',
  'auth.havingAccount': 'لديك حساب؟',
  'auth.noAccount': 'ليس لديك حساب؟',
  'auth.haveAccount': 'تسجيل الدخول',
  'me.title': 'حسابي',
  'me.locale': 'اللغة',
  'me.save': 'حفظ',
  'me.signedInAs': 'مسجّل كـ',
  'me.guest': 'زائر',
  'seller.dashboard': 'لوحة البائع',
  'seller.subscription': 'الاشتراك',
  'seller.chooseTier': 'اختر باقة',
  'seller.activate': 'تفعيل',
  'seller.activeTier': 'الباقة الحالية',
  'seller.createProduct': 'إضافة منتج',
  'seller.myProducts': 'منتجاتي',
  'seller.myOrders': 'طلباتي',
  'seller.brand': 'الماركة',
  'seller.shape': 'شكل الإطار',
  'seller.material': 'الخامة',
  'seller.color': 'اللون',
  'seller.gender': 'النوع',
  'seller.price': 'السعر (بالقرش)',
  'seller.stock': 'المخزون',
  'seller.nameAr': 'الاسم (عربي)',
  'seller.nameEn': 'الاسم (إنجليزي)',
  'seller.descAr': 'الوصف (عربي)',
  'seller.descEn': 'الوصف (إنجليزي)',
  'seller.submit': 'حفظ',
  'seller.readyToShip': 'جاهز للشحن',
  'seller.governorate': 'المحافظة',
  'seller.street': 'العنوان',
  'seller.buyerName': 'اسم المشتري',
  'seller.phone': 'رقم الهاتف',
  'seller.shipAction': 'تأكيد الشحن',
  'seller.noOrders': 'لا توجد طلبات',
  'seller.noProducts': 'لا توجد منتجات',
  'common.backHome': 'العودة للرئيسية',
  'common.loading': 'جارٍ التحميل…',
  'common.language': 'اللغة',
};

const EN: Record<MessageKey, string> = {
  brand: 'souqnazr',
  'nav.home': 'Home',
  'nav.products': 'Products',
  'nav.cart': 'Cart',
  'nav.me': 'My account',
  'nav.seller': 'Seller dashboard',
  'nav.signIn': 'Sign in',
  'nav.signUp': 'Sign up',
  'nav.signOut': 'Sign out',
  'home.title': 'Eyewear for every look',
  'home.subtitle': 'Shop glasses from Egyptian opticians',
  'home.browse': 'Browse products',
  'home.featured': 'Featured',
  'product.price': 'Price',
  'product.stock': 'Stock',
  'product.addToCart': 'Add to cart',
  'product.outOfStock': 'Out of stock',
  'product.similar': 'Similar products',
  'product.fbt': 'Frequently bought together',
  'product.pendingModeration': 'Pending moderation',
  'cart.title': 'Your cart',
  'cart.empty': 'Your cart is empty.',
  'cart.total': 'Total',
  'cart.subtotal': 'Subtotal',
  'cart.shipping': 'Shipping',
  'cart.checkout': 'Checkout',
  'cart.quantity': 'Qty',
  'cart.remove': 'Remove',
  'checkout.title': 'Checkout',
  'checkout.governorate': 'Governorate',
  'checkout.paymentMethod': 'Payment method',
  'checkout.cod': 'Cash on delivery',
  'checkout.online': 'Online',
  'checkout.place': 'Place order',
  'checkout.success': 'Your order was placed',
  'checkout.orderId': 'Order id',
  'checkout.continueShopping': 'Continue shopping',
  'auth.register': 'Create account',
  'auth.login': 'Sign in',
  'auth.email': 'Email',
  'auth.password': 'Password',
  'auth.submit': 'Continue',
  'auth.havingAccount': 'Have an account?',
  'auth.noAccount': "Don't have an account?",
  'auth.haveAccount': 'Sign in',
  'me.title': 'My account',
  'me.locale': 'Language',
  'me.save': 'Save',
  'me.signedInAs': 'Signed in as',
  'me.guest': 'Guest',
  'seller.dashboard': 'Seller dashboard',
  'seller.subscription': 'Subscription',
  'seller.chooseTier': 'Pick a tier',
  'seller.activate': 'Activate',
  'seller.activeTier': 'Active tier',
  'seller.createProduct': 'New product',
  'seller.myProducts': 'My products',
  'seller.myOrders': 'My orders',
  'seller.brand': 'Brand',
  'seller.shape': 'Frame shape',
  'seller.material': 'Material',
  'seller.color': 'Color',
  'seller.gender': 'Gender',
  'seller.price': 'Price (piastres)',
  'seller.stock': 'Stock',
  'seller.nameAr': 'Name (AR)',
  'seller.nameEn': 'Name (EN)',
  'seller.descAr': 'Description (AR)',
  'seller.descEn': 'Description (EN)',
  'seller.submit': 'Save',
  'seller.readyToShip': 'Ready to ship',
  'seller.governorate': 'Governorate',
  'seller.street': 'Street',
  'seller.buyerName': 'Buyer name',
  'seller.phone': 'Phone',
  'seller.shipAction': 'Create shipment',
  'seller.noOrders': 'No orders yet',
  'seller.noProducts': 'No products yet',
  'common.backHome': 'Back to home',
  'common.loading': 'Loading…',
  'common.language': 'Language',
};

const BUNDLES: Record<Locale, Record<MessageKey, string>> = { ar: AR, en: EN };

export function t(locale: Locale, key: MessageKey): string {
  return BUNDLES[locale][key] ?? BUNDLES.ar[key] ?? key;
}

export function formatEGP(amountMinor: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
    style: 'currency',
    currency: 'EGP',
    minimumFractionDigits: 2,
  }).format(amountMinor / 100);
}
