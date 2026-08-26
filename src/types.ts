export type City = { id: string; name: string; slug: string; shopCount?: number };

export type Plan = {
  id: string;
  name: string;
  monthlyPrice: number;
  features: string;
  isFeaturedTier: boolean;
  isActive: boolean;
  subscriberCount?: number;
};

export type ShopRow = {
  id: string;
  name: string;
  city: { id: string; name: string };
  address: string;
  isVisible: boolean;
  isLive: boolean;
  referralDiscount: number;
  ratingAvg: number;
  ratingCount: number;
  reservationCount: number;
  subscription: {
    plan: { id: string; name: string; isFeaturedTier: boolean };
    status: string;
    currentPeriodEnd: string;
    expired: boolean;
  } | null;
  createdAt: string;
};

export type Barber = {
  id: string;
  name: string;
  nameAr: string | null;
  nameCkb: string | null;
  email: string;
  isActive: boolean;
};

export type ShopDetail = {
  id: string;
  name: string;
  nameAr: string | null;
  nameCkb: string | null;
  description: string;
  descriptionAr: string | null;
  descriptionCkb: string | null;
  address: string;
  phone: string;
  imageUrl: string | null;
  cityId: string;
  chairCount: number;
  bufferMin: number;
  // Flat IQD off each of two paired "bring a friend" bookings. 0 = offer off.
  referralDiscount: number;
  utcOffsetMinutes: number;
  latitude: number | null;
  longitude: number | null;
  locationLabel: string | null;
  locationLabelAr: string | null;
  locationLabelCkb: string | null;
  instagramUrl: string | null;
  facebookUrl: string | null;
  tiktokUrl: string | null;
  snapchatUrl: string | null;
  services: {
    id: string;
    name: string;
    nameAr: string | null;
    nameCkb: string | null;
    durationMin: number;
    price: number;
    isActive: boolean;
    // The "Haircut & Beard Trim" combo auto-created with every shop. The
    // backend shields it from removal because quick booking preselects it.
    isStandard: boolean;
  }[];
  openingHours: { weekday: number; openMinute: number; closeMinute: number }[];
  barbers: Barber[];
};

export type Summary = {
  shops: number;
  liveShops: number;
  users: number;
  upcomingReservations: number;
  plans: number;
};

export type BotwShop = {
  id: string;
  name: string;
  city: string;
  ratingAvg: number;
  ratingCount: number;
  planName: string | null;
  monthlyPrice: number | null;
};

export type BotwData = {
  shops: BotwShop[];
  current: string[];
  suggested: string[];
};

export type ReservationRow = {
  id: string;
  status: string;
  startsAt: string;
  customer: string;
  barberName: string | null;
  shopName: string;
  serviceName: string;
  price: number;
};

// A review a customer left on a barbershop (reviews target shops, not
// individual barbers — see the backend Review model).
export type CustomerReview = {
  id: string;
  shopName: string;
  rating: number;
  comment: string;
  createdAt: string;
};

export type CustomerRow = {
  id: string;
  name: string | null;
  email: string;
  createdAt: string;
  reservationCount: number;
  reviewCount: number;
  reviews: CustomerReview[];
};

// One recorded admin action. Written server-side as a side effect of the action
// itself (see backend lib/audit.ts); the panel only ever reads these.
export type AuditEntry = {
  id: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string | null;
  detail: string | null;
  ip: string | null;
  createdAt: string;
};
