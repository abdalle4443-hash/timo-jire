import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "so" | "en";

const dict = {
  discover: ["Dukaamada", "Discover"],
  bookings: ["Ballamahayga", "My bookings"],
  queue: ["Safkayga", "My queue"],
  profile: ["Akoonkayga", "Profile"],
  ownerStudio: ["Maamulka dukaanka", "Owner studio"],
  overview: ["Guud ahaan", "Overview"],
  appointments: ["Ballamaha", "Appointments"],
  ownerQueue: ["Safafka", "Queue"],
  catalog: ["Adeegyo & timo-jarayaal", "Services & barbers"],
  revenue: ["Dakhliga", "Revenue"],
  signIn: ["Gal", "Sign in"],
  signUp: ["Akoon samee", "Create account"],
  signOut: ["Ka bax", "Sign out"],
  welcomeBack: ["Ku soo dhawoow", "Welcome back"],
  getStarted: ["Bilow", "Get started"],
  signInTitle: ["Gal Timo-Jire", "Sign in to Timo-Jire"],
  signUpTitle: ["Akoonkaaga samee", "Create your account"],
  fullName: ["Magaca oo buuxa", "Full name"],
  email: ["Email", "Email address"],
  password: ["Furaha sirta ah", "Password"],
  pleaseWait: ["Fadlan sug…", "Please wait…"],
  newHere: ["Timo-Jire ma ku cusub tahay?", "New to Timo-Jire?"],
  haveAccount: ["Akoon ma leedahay?", "Already have an account?"],
  browseWithoutLogin: ["Dukaamada eeg adigoon galin", "Browse shops without signing in"],
  confirmEmailNotice: [
    "Akoonka waa la sameeyay. Fadlan email-kaaga ka xaqiiji link-ga aan kuu dirnay, dabadeed soo gal.",
    "Account created. Please confirm the link we emailed you, then sign in.",
  ],
  resendConfirmation: ["Link-ga xaqiijinta mar kale dir", "Resend confirmation email"],
  confirmationResent: ["Link-gii waa la diray. Email-kaaga eeg.", "Confirmation email sent. Check your inbox."],
  errInvalidCredentials: ["Email ama furaha waa khaldan yahay.", "Email or password is incorrect."],
  errEmailNotConfirmed: [
    "Email-kaaga weli lama xaqiijin. Link-ga aan kuu dirnay riix, ama mar kale dirso.",
    "Your email is not confirmed yet. Use the link we sent, or resend it below.",
  ],
  errRateLimit: [
    "Email diristu waa xadidan tahay hadda. Muddo yar sug oo mar kale isku day.",
    "Email sending is rate-limited right now. Wait a little and try again.",
  ],
  errUserExists: ["Email-kan akoon hore ayuu u leeyahay. Gal.", "This email already has an account. Sign in."],
  errWeakPassword: ["Furaha waa inuu ugu yaraan 6 xaraf ahaadaa.", "Password must be at least 6 characters."],
  errInvalidEmail: ["Email-kan waa khaldan yahay.", "That email address is invalid."],
  errGeneric: ["Waxbaa khaldamay. Mar kale isku day.", "Something went wrong. Please try again."],
  heroEyebrow: ["Timo-jarid fudud", "Grooming, made simpler"],
  heroTitle: ["Xiirashadaada xigta halkan ayay ka bilaabataa.", "Your next great cut starts here."],
  heroSub: [
    "Dukaan dooro, adeeg iyo timo-jare dooro, safkaaga si toos ah u arag.",
    "Choose a shop, pick a service and barber, and watch your queue live.",
  ],
  searchShops: ["Dukaan ama magaalo raadi…", "Search shops or city…"],
  noShopsTitle: ["Weli dukaan ma jiro", "No shops yet"],
  noShopsBody: [
    "Dukaamada Timo-Jire weli lama furin. Haddii aad dukaan leedahay, akoon samee oo dukaankaaga fur.",
    "No Timo-Jire shops are open yet. If you own a shop, create an account and open yours.",
  ],
  openYourShop: ["Dukaankaaga fur", "Open your shop"],
  bookNow: ["Ballan qabso", "Book now"],
  closedToday: ["Maanta waa xiran yahay", "Closed today"],
  openUntil: ["Furan ilaa", "Open until"],
  opensAt: ["Wuxuu furmaa", "Opens"],
  fridayClosed: ["Jimcaha waa xiran nahay", "Closed on Fridays"],
  chooseService: ["Adeeg dooro", "Choose a service"],
  chooseBarber: ["Timo-jare dooro", "Choose a barber"],
  chooseChair: ["Kursi dooro", "Choose a chair"],
  chooseTime: ["Maalin iyo waqti dooro", "Choose day & time"],
  confirmBooking: ["Ballanta xaqiiji", "Confirm booking"],
  back: ["Dib u noqo", "Back"],
  continue: ["Sii wad", "Continue"],
  minutes: ["daqiiqo", "min"],
  payAtShop: ["Dukaanka ku bixi", "Pay at the shop"],
  paymentMethod: ["Habka bixinta", "Payment method"],
  cash: ["Cash", "Cash"],
  ticket: ["Tigidhkaaga", "Your ticket"],
  queuePosition: ["Booska safka", "Queue position"],
  peopleAhead: ["qof ayaa kaa horreeya", "people ahead of you"],
  oneAhead: ["1 qof ayaa kaa horreeya", "1 person ahead of you"],
  yourTurn: ["Doorkaagu waa yimid!", "It's your turn!"],
  estWait: ["Sugitaan qiyaas ah", "Estimated wait"],
  bookingConfirmed: ["Ballantaadu waa diyaar!", "Your booking is confirmed!"],
  viewQueue: ["Safkayga arag", "View my queue"],
  cancelBooking: ["Ballanta jooji", "Cancel booking"],
  cancelled: ["Waa la joojiyay", "Cancelled"],
  completed: ["Waa dhammaatay", "Completed"],
  waiting: ["Sugaya", "Waiting"],
  called: ["Waa la yeedhay", "Called"],
  inService: ["Kursiga ku jira", "In service"],
  skipped: ["Waa la dhaafay", "Skipped"],
  confirmed: ["Waa la xaqiijiyay", "Confirmed"],
  pending: ["Sugaya xaqiijin", "Pending"],
  noShow: ["Ma imaan", "No-show"],
  rateYourCut: ["Qiimee xiirashadaadii", "Rate your haircut"],
  rateBarber: ["Timo-jareha qiimee", "Rate your barber"],
  rateChair: ["Kursiga qiimee", "Rate the chair"],
  feedbackPlaceholder: ["Feedback-kaaga qor (ikhtiyaari)…", "Write your feedback (optional)…"],
  submitReview: ["Qiimaynta dir", "Submit review"],
  thanksReview: ["Mahadsanid! Qiimayntaadu waa la diray.", "Thank you! Your review was sent."],
  noBookingsTitle: ["Ballan ma lihid", "No bookings yet"],
  noBookingsBody: ["Markaad ballan qabsato halkan ayay ka muuqanaysaa.", "When you book, it will appear here."],
  noQueueTitle: ["Saf kuma jirtid", "You're not in a queue"],
  noQueueBody: ["Ballan qabso si aad safka u gasho.", "Book an appointment to join a queue."],
  notifications: ["Ogeysiisyada", "Notifications"],
  noNotifications: ["Ogeysiis cusub ma jiro.", "No new notifications."],
  notifConfirmed: ["Ballantaadu waa la xaqiijiyay", "Booking confirmed"],
  notifApproaching: ["Doorkaagu waa soo dhow yahay", "Your turn is approaching"],
  notifCalled: ["Timo-jarehu waa ku yeedhayaa!", "Your barber is calling you!"],
  notifCancelled: ["Ballanta waa la joojiyay", "Booking cancelled"],
  notifCompleted: ["Xiirashadu waa dhammaatay — qiimee!", "Haircut complete — rate it!"],
  createShopTitle: ["Dukaankaaga fur", "Open your shop"],
  createShopBody: [
    "Dukaan samee, adeegyo iyo timo-jarayaal ku dar, kadib macaamiishu waa ballansan karaan.",
    "Create your shop, add services and barbers, then customers can book.",
  ],
  shopName: ["Magaca dukaanka", "Shop name"],
  city: ["Magaalada", "City"],
  address: ["Cinwaanka", "Address"],
  phone: ["Telefoon", "Phone"],
  description: ["Sharaxaad", "Description"],
  createShop: ["Dukaanka samee", "Create shop"],
  shopCreated: ["Dukaankaagu waa diyaar!", "Your shop is ready!"],
  todayAppointments: ["Ballamaha maanta", "Today's appointments"],
  currentQueue: ["Safka hadda", "Current queue"],
  completedToday: ["Maanta dhammaaday", "Completed today"],
  revenueToday: ["Dakhliga maanta", "Revenue today"],
  revenueMonth: ["Dakhliga bishan", "Revenue this month"],
  addWalkIn: ["Macmiil soo galay ku dar", "Add walk-in"],
  walkInName: ["Magaca macmiilka", "Customer name"],
  callNext: ["Yeedh qofka xiga", "Call next"],
  startService: ["Bilow", "Start"],
  finishService: ["Waan u dhammeeyay", "I finished"],
  skip: ["Dhaaf", "Skip"],
  cancel: ["Jooji", "Cancel"],
  markPaid: ["Bixiyay calaamadee", "Mark paid"],
  markUnpaid: ["Aan bixin calaamadee", "Mark unpaid"],
  paid: ["Waa bixiyay", "Paid"],
  unpaid: ["Weli ma bixin", "Unpaid"],
  services: ["Adeegyada", "Services"],
  barbers: ["Timo-jarayaasha", "Barbers"],
  chairs: ["Kuraasta", "Chairs"],
  hours: ["Saacadaha shaqada", "Business hours"],
  shopDetails: ["Xogta dukaanka", "Shop details"],
  addService: ["Adeeg ku dar", "Add service"],
  addBarber: ["Timo-jare ku dar", "Add barber"],
  addChair: ["Kursi ku dar", "Add chair"],
  price: ["Qiimaha ($)", "Price ($)"],
  durationMin: ["Muddada (daqiiqo)", "Duration (minutes)"],
  name: ["Magaca", "Name"],
  specialty: ["Takhasus / sharaxaad", "Specialty / bio"],
  active: ["Shaqaynaya", "Active"],
  save: ["Kaydi", "Save"],
  edit: ["Beddel", "Edit"],
  remove: ["Tirtir", "Remove"],
  closed: ["Xiran", "Closed"],
  open: ["Furan", "Open"],
  reviews: ["Qiimaynta macaamiisha", "Customer reviews"],
  noReviews: ["Weli qiimayn ma jirto.", "No reviews yet."],
  barberPerformance: ["Shaqada timo-jarayaasha", "Barber performance"],
  cutsDone: ["xiirasho dhammaatay", "completed cuts"],
  loading: ["Waa la soo rarayaa…", "Loading…"],
  retry: ["Mar kale isku day", "Try again"],
  loginToBook: ["Gal si aad u ballansato", "Sign in to book"],
  catalogNeedsLogin: [
    "Adeegyada dukaankan si aad u aragto fadlan gal akoonkaaga.",
    "Sign in to see this shop's services and barbers.",
  ],
  slotTaken: ["Waqtigaas waa buuxaa. Mid kale dooro.", "That time is taken. Choose another."],
  saved: ["Waa la kaydiyay", "Saved"],
  language: ["Luqadda", "Language"],
  viewAsCustomer: ["Macmiil ahaan u eeg", "View as customer"],
  myShops: ["Dukaamadayda", "My shops"],
  selectShop: ["Dukaan dooro", "Select shop"],
  allShops: ["Dukaamada oo dhan", "All shops"],
  walkIn: ["Soo galay", "Walk-in"],
  online: ["Online", "Online"],
  queueEmpty: ["Safku waa madhan yahay.", "The queue is empty."],
  noAppointmentsToday: ["Maanta ballan ma jirto.", "No appointments today."],
  customer: ["Macmiil", "Customer"],
  service: ["Adeeg", "Service"],
  barber: ["Timo-jare", "Barber"],
  chair: ["Kursi", "Chair"],
  time: ["Waqti", "Time"],
  status: ["Xaalad", "Status"],
  amount: ["Lacagta", "Amount"],
  method: ["Habka", "Method"],
  recentPayments: ["Bixintii ugu dambaysay", "Recent payments"],
  noPayments: ["Weli bixin lama diiwaan gelin.", "No payments recorded yet."],
  recordPayment: ["Bixin diiwaan geli", "Record payment"],
  profileSaved: ["Akoonka waa la cusboonaysiiyay", "Profile updated"],
  secureAccess: ["Gelitaan ammaan ah", "Secure access"],
  protectedBy: ["Akoonkaaga waxaa ilaaliya Supabase Auth", "Your account is protected by Supabase authentication"],
} as const;

export type TKey = keyof typeof dict;

type LangCtx = { lang: Lang; setLang: (l: Lang) => void; t: (k: TKey) => string };
const Ctx = createContext<LangCtx>({ lang: "so", setLang: () => undefined, t: (k) => dict[k][0] });

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      return (localStorage.getItem("timo-jire-lang") as Lang) || "so";
    } catch {
      return "so";
    }
  });
  const setLang = (l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem("timo-jire-lang", l);
    } catch {
      /* ignore */
    }
  };
  useEffect(() => {
    document.documentElement.lang = lang === "so" ? "so" : "en";
  }, [lang]);
  const t = (k: TKey) => dict[k][lang === "so" ? 0 : 1];
  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>;
}

export function useLang() {
  return useContext(Ctx);
}

export const DAY_NAMES: Record<Lang, string[]> = {
  so: ["Axad", "Isniin", "Salaasa", "Arbaco", "Khamiis", "Jimco", "Sabti"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};
