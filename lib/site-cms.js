import { permitted, audit } from "./platform.js";

export const DEFAULT_BANK = {
  enabled: true,
  bankName: "MCB Islamic Bank",
  accountTitle: "Muhammad Usman Ghani",
  iban: "PK68MCIB0651008336380001",
  branch: "",
  instructions:
    "Please include your name or donation reference in the bank transfer memo.",
  registrationNoteEnabled: true,
  registrationNote:
    "Ihya-e-Islam Organization is currently in its registration phase. We will have Ihya-e-Islam's official organization bank account very soon, inshaAllah. Until then, donations are securely received through the designated interim account below.",
};

export const PAGE_KEYS = [
  { key: "global", label: "All pages (Site-wide banner)", group: "Global" },
  { key: "home", label: "Home Page", group: "Website" },
  { key: "our-work", label: "Portfolio / Our Work & Impact", group: "Website" },
  { key: "programs", label: "Programs & Services", group: "Website" },
  { key: "digital-solutions", label: "Digital Solutions", group: "Website" },
  { key: "activities", label: "Activities (Events & Courses)", group: "Website" },
  { key: "volunteer", label: "Volunteer / Ansar Corps", group: "Website" },
  { key: "community", label: "Community Directory", group: "Website" },
  { key: "quran", label: "Quran & Audio Quran", group: "Knowledge" },
  { key: "hadith", label: "Hadith / Sahih al-Bukhari", group: "Knowledge" },
  { key: "seerah", label: "Seerah & Khulafa", group: "Knowledge" },
  { key: "tools", label: "Islamic Tools", group: "Knowledge" },
  { key: "transparency", label: "Fund Transparency", group: "Trust & Contact" },
  { key: "contact", label: "Contact Us", group: "Trust & Contact" },
  { key: "report", label: "Report a Crime", group: "Trust & Contact" },
  { key: "portal", label: "Member Portal — Overview", group: "Portal" },
  { key: "portal/don", label: "Member Portal — Donations", group: "Portal" },
  { key: "portal/vol", label: "Member Portal — Volunteering", group: "Portal" },
  { key: "portal/learn", label: "Member Portal — Learning", group: "Portal" },
  { key: "portal/rep", label: "Member Portal — My Reports", group: "Portal" },
  { key: "portal/settings", label: "Member Portal — Settings", group: "Portal" },
  { key: "hub", label: "Portal — All Services Hub", group: "Portal" },
  {
    key: "donation-tracking",
    label: "Portal — Donation Tracking",
    group: "Portal",
  },
  { key: "staff", label: "Staff Portal", group: "Portal" },
];

const VALID_PAGE_KEYS = new Set(PAGE_KEYS.map((p) => p.key));
const VALID_TONES = new Set(["yellow", "emerald", "info", "neutral"]);
const VALID_SECTION_KINDS = new Set([
  "content",
  "cards",
  "gallery",
  "cta",
  "notice",
]);
const VALID_SECTION_TONES = new Set(["default", "yellow", "emerald", "dark"]);
const VALID_STAFF_ROLES = new Set([
  "admin",
  "chairman",
  "trustee",
  "finance",
  "scholar",
  "city_coordinator",
  "unit_lead",
  "field_officer",
]);

const cleanStr = (v, max = 1000) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

const safeJson = (raw, fallback) => {
  if (!raw || typeof raw !== "string") return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : fallback;
  } catch {
    return fallback;
  }
};

export function formatBankDetailsText(bank) {
  const lines = [];
  if (bank.bankName) lines.push(`Bank: ${bank.bankName}`);
  if (bank.accountTitle) lines.push(`Account Title: ${bank.accountTitle}`);
  if (bank.iban) lines.push(`IBAN: ${bank.iban}`);
  if (bank.branch) lines.push(`Branch: ${bank.branch}`);
  if (bank.instructions) lines.push(bank.instructions);
  return lines.join("\n");
}

async function readSettingsMap(db) {
  try {
    const rows = (await db.prepare("SELECT key, value FROM settings").all())
      .results;
    const map = {};
    for (const row of rows) map[row.key] = row.value;
    return map;
  } catch {
    return {};
  }
}

async function upsertSetting(db, key, value) {
  await db
    .prepare(
      "INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
    )
    .bind(key, String(value))
    .run();
}

const QR_MIME_EXT = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};
const QR_MAX_BYTES = 2 * 1024 * 1024;

function matchesImageMagic(bytes, mime) {
  if (bytes.length < 12) return false;
  if (mime === "image/png") {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    );
  }
  if (mime === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mime === "image/webp") {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}

async function readQrMeta(db) {
  try {
    return await db
      .prepare("SELECT mime, size, updated_at FROM site_media WHERE key='bank_qr'")
      .first();
  } catch {
    return null;
  }
}

const safeHref = (raw) => {
  const v = cleanStr(raw, 300);
  return v && /^(#|\/|https:\/\/)/i.test(v) ? v : "";
};

const safeMediaKey = (raw) => {
  const v = cleanStr(raw, 80);
  return /^media-[a-z0-9-]{8,64}$/i.test(v) ? v : "";
};

export const BUILTIN_SECTIONS = {
  home: [
    {
      index: 0,
      label: "Hero Banner & Daily Ayah/Hadith",
      tone: "dark",
      eyebrow: "AL-MA'IDAH 5:32",
      heading: "Save one soul, and you have revived all of humanity",
      body: "Ihya-e-Islam works to revive the way of the Prophet ﷺ and the Khulafa Rashidun: knowledge that changes hearts, service that meets needs, and reform that heals a hurting society. One Ummah. No sect. Quran and Sunnah.",
      buttonLabel: "Donate now",
      buttonHref: "#donate",
      items: ["Ayah of the day", "Hadith of the day", "Join the Ansar Corps"],
    },
    {
      index: 1,
      label: "Our Manhaj (Five Principles)",
      tone: "default",
      eyebrow: "Our manhaj",
      heading: "Five principles we do not compromise on",
      body: "Core Islamic methodology guiding every initiative.",
      items: [
        "Tauheed — Allah alone is worshipped.",
        "Quran & Sunnah — Authentic sources only.",
        "The Khulafa model — Abu Bakr, Umar, Uthman & Ali (RA).",
        "No firqa — Every Muslim is welcome.",
        "Wisdom, not force — Lawful, wise community counsel.",
      ],
    },
    {
      index: 2,
      label: "What We Do (Four Branches of Work)",
      tone: "default",
      eyebrow: "What we do",
      heading: "Four branches of work",
      body: "Each one follows a model from Madinah: the masjid as a school, the Mawakhat as brotherhood, the Bayt al-Mal as care for the poor.",
      buttonLabel: "All programs",
      buttonHref: "#programs",
      items: ["Ilm (Knowledge)", "Islah (Social reform)", "Khidmat (Service)", "Tarbiyah (Youth & family)"],
    },
    {
      index: 3,
      label: "Year-One Targets (1448 AH)",
      tone: "dark",
      eyebrow: "Year-one targets · 1448 AH",
      heading: "What we aim to do by Ramadan",
      body: "Community goals for knowledge circles, orphan care, water wells, and relief drives.",
    },
    {
      index: 4,
      label: "Current Appeals & Donate",
      tone: "default",
      eyebrow: "Current appeals",
      heading: "Give where it is needed now",
      body: "Every appeal has its own account. Zakat never mixes with general funds.",
      buttonLabel: "Donate",
      buttonHref: "#donate",
      items: ["Where most needed", "Zakat", "Winter relief", "Orphan sponsorship", "Knowledge & Maktab", "Water wells"],
    },
    {
      index: 5,
      label: "Zakat Calculator & Community",
      tone: "default",
      eyebrow: "Tools & Community",
      heading: "Calculate Zakat & explore community services",
      body: "Built-in Zakat calculator (gold/silver nisab) alongside quick access to member services.",
    },
    {
      index: 6,
      label: "Report a Crime Banner",
      tone: "yellow",
      eyebrow: "Community safety",
      heading: "Seen a crime or someone at risk?",
      body: "Report it safely, even anonymously. We pass verified reports to the police and support the victims. In an emergency, call 15 first.",
      buttonLabel: "Report a crime",
      buttonHref: "#report",
    },
  ],
  "our-work": [
    {
      index: 0,
      label: "Hero Banner (Our Work & Your Impact)",
      tone: "dark",
      eyebrow: "Our Work & Your Impact",
      heading: "Follow the work. See your impact.",
      body: "Explore the purpose of each fund, published fieldwork and your own donation records.",
      buttonLabel: "Track your donation",
      buttonHref: "#track-donation",
    },
    {
      index: 1,
      label: "Fund Filters & Fieldwork Cards",
      tone: "default",
      eyebrow: "Fund updates",
      heading: "Fieldwork & fund breakdown",
      body: "Explore each fund's purpose, reporting approach, and published fieldwork media.",
      items: ["Where most needed", "Zakat", "Winter relief", "Orphan sponsorship", "Knowledge & Maktab", "Water wells"],
    },
  ],
  programs: [
    {
      index: 0,
      label: "Programs Hero Banner",
      tone: "dark",
      eyebrow: "Programs",
      heading: "Healing society the way Madinah was built",
      body: "We educate, rehabilitate and serve. We never punish or confront: that belongs to the courts and police, as it did to the qadi in the time of the Khulafa.",
    },
    {
      index: 1,
      label: "Programs List",
      tone: "default",
      eyebrow: "Branches",
      heading: "All active programs & initiatives",
      body: "Detailed breakdown of Ilm, Islah, Khidmat, and Tarbiyah programs.",
    },
  ],
  "digital-solutions": [
    {
      index: 0,
      label: "Digital Solutions Hero & Workspace Preview",
      tone: "dark",
      eyebrow: "Our Digital Solutions",
      heading: "Digital tools for maktabs, madaris & mosques",
      body: "Practical software for religious education, attendance, donations, and transparent community administration.",
      buttonLabel: "Discuss your needs",
      buttonHref: "#contact/form",
    },
    {
      index: 1,
      label: "Start with Your Institution (Maktabs & Mosques)",
      tone: "default",
      eyebrow: "Start with your institution",
      heading: "Less paperwork. Clearer records.",
      body: "Two practical starting points for religious education and mosque administration.",
      items: ["For religious maktabs & madaris", "For mosques & mosque committees"],
    },
    {
      index: 2,
      label: "More Ways to Serve Society",
      tone: "default",
      eyebrow: "More ways to serve society",
      heading: "Digital solutions worth building next.",
      body: "Suggested services we can scope with your team, based on local needs, staffing and consent requirements.",
    },
    {
      index: 3,
      label: "A Practical Way Forward (Process)",
      tone: "default",
      eyebrow: "A practical way forward",
      heading: "Build around the people using it.",
      body: "Step-by-step discovery, pilot rollout, training, and ongoing support.",
    },
    {
      index: 4,
      label: "Contact / Get Started CTA",
      tone: "emerald",
      eyebrow: "Get started",
      heading: "Plan your institution's digital portal",
      body: "Reach out to our team to discuss your maktab, madrasa, or mosque portal.",
      buttonLabel: "Contact us",
      buttonHref: "#contact/form",
    },
  ],
  activities: [
    {
      index: 0,
      label: "Events, Shifts & Courses List",
      tone: "default",
      eyebrow: "Community",
      heading: "Events, shifts & courses",
      body: "Live published community events, volunteer shifts, and learning courses.",
    },
  ],
  volunteer: [
    {
      index: 0,
      label: "Ansar Corps Hero Banner",
      tone: "dark",
      eyebrow: "Ansar Corps · انصار کور",
      heading: "Serve your community with discipline and mercy",
      body: "Join Brothers' units or the Sisters' wing across Pakistan.",
    },
    {
      index: 1,
      label: "Volunteer Units & Registration Form",
      tone: "default",
      eyebrow: "Join us",
      heading: "3-step volunteer application",
      body: "Choose your city, unit, skills, and weekly availability.",
    },
  ],
  community: [
    {
      index: 0,
      label: "Community Directory & Services",
      tone: "default",
      eyebrow: "Community",
      heading: "Partner mosques, blood alerts & community help",
      body: "Public partner mosque directory, nikah classes, mediation, and moderated community boards.",
    },
  ],
  quran: [
    {
      index: 0,
      label: "Al-Quran Hero Banner",
      tone: "dark",
      eyebrow: "Al-Quran al-Kareem",
      heading: "Read, understand, live by it",
      body: "Arabic text with plain English & Urdu translation, Audio Quran, and thematic verses.",
    },
    {
      index: 1,
      label: "Quran Reader & Search",
      tone: "default",
      eyebrow: "Reader",
      heading: "Surah selector, translations & bookmarks",
      body: "Full 114-surah reader with search and Audio Quran tabs.",
    },
  ],
  hadith: [
    {
      index: 0,
      label: "Hadith Hero Banner",
      tone: "dark",
      eyebrow: "Sunnah of the Messenger ﷺ",
      heading: "Hadith with source and grading",
      body: "Only authentic narrations, each with its narrator and book reference, so anyone can check it.",
    },
    {
      index: 1,
      label: "Hadith Collections & Bukhari Reader",
      tone: "default",
      eyebrow: "Collections",
      heading: "Complete Arabic & English Sahih al-Bukhari",
      body: "Browse all 97 books and search narrations in Arabic or English.",
    },
  ],
  seerah: [
    {
      index: 0,
      label: "Seerah & Khulafa Hero Banner",
      tone: "dark",
      eyebrow: "The model we follow",
      heading: "The Prophet ﷺ and the Khulafa Rashidun",
      body: "Verified Seerah readings and lessons from the rightly guided caliphs.",
    },
    {
      index: 1,
      label: "Seerah Timeline",
      tone: "default",
      eyebrow: "Seerah timeline",
      heading: "Moments that shape our work",
      body: "Key events from Makkah and Madinah with study notes.",
    },
    {
      index: 2,
      label: "Al-Khulafa ar-Rashidun",
      tone: "default",
      eyebrow: "Al-Khulafa ar-Rashidun",
      heading: "Four rightly guided leaders, 30 years",
      body: "What each did for ordinary people, and what Ihya-e-Islam takes from them.",
    },
  ],
  tools: [
    {
      index: 0,
      label: "Islamic Tools (Prayer Times, Qibla, Hijri)",
      tone: "default",
      eyebrow: "Islamic tools",
      heading: "Prayer times, Qibla direction & Hijri calendar",
      body: "Calculated locally with Adhan — no tracking or external API required.",
    },
  ],
  transparency: [
    {
      index: 0,
      label: "Fund Transparency & Spending Reports",
      tone: "default",
      eyebrow: "Accountability",
      heading: "Public fund transparency",
      body: "Only bank-referenced payments with independent approvals are published. Zakat and general funds remain strictly separate.",
    },
  ],
  contact: [
    {
      index: 0,
      label: "Contact Hero Banner",
      tone: "dark",
      eyebrow: "We're here to listen",
      heading: "Let's connect.",
      body: "Questions, support or a conversation about serving the community. Find the right way to reach Ihya-e-Islam.",
    },
    {
      index: 1,
      label: "Contact Tabs & Enquiry Form",
      tone: "default",
      eyebrow: "Ways to reach us",
      heading: "Help & Support, Contact Form, and WhatsApp",
      body: "Interactive contact form, WhatsApp direct link, and support guidance.",
    },
  ],
  report: [
    {
      index: 0,
      label: "Report a Crime Hero & Emergency Notice",
      tone: "dark",
      eyebrow: "Confidential safety reporting",
      heading: "Report a crime or someone at risk",
      body: "In an emergency call 15 first. Anonymous reporting supported with private tracking key.",
    },
    {
      index: 1,
      label: "Crime Report Form",
      tone: "default",
      eyebrow: "Submit report",
      heading: "Confidential incident form",
      body: "Encrypted submission reviewed only by authorized handlers.",
    },
  ],
  portal: [
    {
      index: 0,
      label: "Member Portal Overview",
      tone: "default",
      eyebrow: "Member portal",
      heading: "Overview, giving summary, shifts & learning",
      body: "Signed-in member dashboard with giving totals, pledges, volunteer hours, and learning progress.",
    },
  ],
  "portal/don": [
    {
      index: 0,
      label: "Member Portal — Donations",
      tone: "default",
      eyebrow: "Member portal",
      heading: "My donations, monthly pledges & receipts",
      body: "View pending and confirmed donations, pause/resume pledges, and download receipts.",
    },
  ],
  "portal/vol": [
    {
      index: 0,
      label: "Member Portal — Volunteering",
      tone: "default",
      eyebrow: "Member portal",
      heading: "My volunteer shifts & hours",
      body: "Booked shifts, check-ins, and lead-confirmed service hours.",
    },
  ],
  "portal/learn": [
    {
      index: 0,
      label: "Member Portal — Learning",
      tone: "default",
      eyebrow: "Member portal",
      heading: "Enrolled courses & progress",
      body: "Seerah School, Ansar Corps orientation, and saved Quran bookmarks.",
    },
  ],
  "portal/rep": [
    {
      index: 0,
      label: "Member Portal — My Reports",
      tone: "default",
      eyebrow: "Member portal",
      heading: "My submitted reports & suggestions",
      body: "Status updates for your linked reports and suggestions.",
    },
  ],
  "portal/settings": [
    {
      index: 0,
      label: "Member Portal — Settings",
      tone: "default",
      eyebrow: "Member portal",
      heading: "Account settings, email privacy & password",
      body: "Manage password, email visibility, and session preferences.",
    },
  ],
  hub: [
    {
      index: 0,
      label: "All Services Hub",
      tone: "default",
      eyebrow: "Ihya-e-Islam portal",
      heading: "All member & community services",
      body: "Quick directory of donor, volunteer, student, beneficiary, and community workflows.",
    },
  ],
  "donation-tracking": [
    {
      index: 0,
      label: "Donation Tracking & Allocations",
      tone: "default",
      eyebrow: "Donor transparency",
      heading: "Track where your confirmed donation went",
      body: "Shows allocations linked to your confirmed donations with consented impact updates.",
    },
  ],
  staff: [
    {
      index: 0,
      label: "Staff Portal Workspace",
      tone: "default",
      eyebrow: "Staff portal",
      heading: "Role-controlled staff & finance workspace",
      body: "Case assignments, payment approvals, bank reconciliation, and staff management.",
    },
  ],
};

function sanitizeBuiltinOverrides(raw) {
  if (!raw || typeof raw !== "object") return {};
  const out = {};
  for (const [idxStr, val] of Object.entries(raw)) {
    const idx = Number(idxStr);
    if (!Number.isInteger(idx) || idx < 0 || idx > 20 || !val || typeof val !== "object")
      continue;
    const entry = {
      hidden: Boolean(val.hidden),
      eyebrow: cleanStr(val.eyebrow, 120),
      heading: cleanStr(val.heading, 220),
      body: cleanStr(val.body, 2000),
      extraBody: cleanStr(val.extraBody, 2000),
      imageKey: safeMediaKey(val.imageKey),
      imageAlt: cleanStr(val.imageAlt, 200),
      imageCaption: cleanStr(val.imageCaption, 300),
      buttonLabel: cleanStr(val.buttonLabel, 80),
      buttonHref: safeHref(val.buttonHref),
    };
    const hasAny =
      entry.hidden ||
      entry.eyebrow ||
      entry.heading ||
      entry.body ||
      entry.extraBody ||
      entry.imageKey ||
      entry.buttonLabel;
    if (hasAny) out[String(idx)] = entry;
  }
  return out;
}

function sanitizeSitePages(raw) {
  if (!raw || typeof raw !== "object") return {};
  const pages = {};
  for (const [pageKey, pageVal] of Object.entries(raw)) {
    if (!VALID_PAGE_KEYS.has(pageKey) || pageKey === "global") continue;
    if (!pageVal || typeof pageVal !== "object") continue;
    const rawSections = Array.isArray(pageVal.sections) ? pageVal.sections : [];
    const sections = [];
    for (const s of rawSections.slice(0, 30)) {
      if (!s || typeof s !== "object") continue;
      const kind = VALID_SECTION_KINDS.has(s.kind) ? s.kind : "content";
      const rawItems = Array.isArray(s.items) ? s.items : [];
      const items = rawItems.slice(0, 24).map((it, idx) => ({
        id: cleanStr(it?.id, 60) || `item-${idx + 1}`,
        title: cleanStr(it?.title, 160),
        subtitle: cleanStr(it?.subtitle, 160),
        body: cleanStr(it?.body, 1200),
        imageKey: safeMediaKey(it?.imageKey),
        imageAlt: cleanStr(it?.imageAlt, 200),
        linkLabel: cleanStr(it?.linkLabel, 80),
        linkHref: safeHref(it?.linkHref),
      }));
      sections.push({
        id: cleanStr(s.id, 60) || `sec-${sections.length + 1}`,
        kind,
        position: s.position === "top" ? "top" : "bottom",
        eyebrow: cleanStr(s.eyebrow, 100),
        heading: cleanStr(s.heading, 200),
        body: cleanStr(s.body, 3000),
        imageKey: safeMediaKey(s.imageKey),
        imageAlt: cleanStr(s.imageAlt, 200),
        imageCaption: cleanStr(s.imageCaption, 300),
        buttonLabel: cleanStr(s.buttonLabel, 80),
        buttonHref: safeHref(s.buttonHref),
        tone: VALID_SECTION_TONES.has(s.tone) ? s.tone : "default",
        visible: s.visible !== false,
        items,
      });
    }
    const pageTitle = cleanStr(pageVal.pageTitle, 200);
    const pageSubtitle = cleanStr(pageVal.pageSubtitle, 600);
    const hideDefault = Boolean(pageVal.hideDefault);
    const builtinOverrides = sanitizeBuiltinOverrides(pageVal.builtinOverrides);
    if (
      !pageTitle &&
      !pageSubtitle &&
      !hideDefault &&
      sections.length === 0 &&
      Object.keys(builtinOverrides).length === 0
    ) {
      continue;
    }
    pages[pageKey] = {
      pageTitle,
      pageSubtitle,
      hideDefault,
      builtinOverrides,
      sections,
    };
  }
  return pages;
}

export async function getSiteConfig(db, env) {
  const [s, qrMeta] = await Promise.all([readSettingsMap(db), readQrMeta(db)]);
  const hasDbBank = Object.prototype.hasOwnProperty.call(s, "bank_iban");
  const envBank = cleanStr(env?.BANK_DETAILS || "", 2000);
  const qrUpdatedAt = qrMeta?.updated_at ? String(qrMeta.updated_at) : "";
  const qrVersion = qrUpdatedAt ? encodeURIComponent(qrUpdatedAt) : "";

  const bank = {
    enabled:
      s.bank_enabled !== undefined
        ? s.bank_enabled === "true"
        : Boolean(envBank || DEFAULT_BANK.iban),
    bankName: hasDbBank
      ? cleanStr(s.bank_name, 160)
      : envBank
        ? ""
        : DEFAULT_BANK.bankName,
    accountTitle: hasDbBank
      ? cleanStr(s.bank_account_title, 160)
      : envBank
        ? ""
        : DEFAULT_BANK.accountTitle,
    iban: hasDbBank
      ? cleanStr(s.bank_iban, 64)
      : envBank
        ? ""
        : DEFAULT_BANK.iban,
    branch: hasDbBank ? cleanStr(s.bank_branch, 160) : "",
    instructions:
      s.bank_instructions !== undefined
        ? cleanStr(s.bank_instructions, 600)
        : DEFAULT_BANK.instructions,
    registrationNoteEnabled:
      s.bank_registration_note_enabled !== undefined
        ? s.bank_registration_note_enabled === "true"
        : DEFAULT_BANK.registrationNoteEnabled,
    registrationNote:
      s.bank_registration_note !== undefined
        ? cleanStr(s.bank_registration_note, 1000)
        : DEFAULT_BANK.registrationNote,
    hasQr: Boolean(qrMeta),
    qrUrl: qrMeta ? `/api/public/bank-qr?v=${qrVersion}` : "",
    qrDownloadUrl: qrMeta ? `/api/public/bank-qr?download=1&v=${qrVersion}` : "",
    qrUpdatedAt,
  };

  const formattedBank = formatBankDetailsText(bank) || envBank;
  const enabled = bank.enabled && Boolean(formattedBank);
  const ilmaDonationsOpen =
    s.ilma_donations_open !== undefined
      ? s.ilma_donations_open === "true"
      : true;

  const rawBanners = safeJson(s.site_banners, {});
  const banners = {};
  for (const [k, v] of Object.entries(rawBanners)) {
    if (!VALID_PAGE_KEYS.has(k) || !v || typeof v !== "object") continue;
    banners[k] = {
      enabled: Boolean(v.enabled),
      tone: VALID_TONES.has(v.tone) ? v.tone : "yellow",
      title: cleanStr(v.title, 160),
      message: cleanStr(v.message, 1000),
      linkLabel: cleanStr(v.linkLabel, 80),
      linkHref: cleanStr(v.linkHref, 300),
    };
  }

  const rawOverrides = safeJson(s.site_overrides, {});
  const overrides = {
    heroTitle: cleanStr(rawOverrides.heroTitle, 200),
    heroSubtitle: cleanStr(rawOverrides.heroSubtitle, 600),
    tagline: cleanStr(rawOverrides.tagline, 200),
    footerNote: cleanStr(rawOverrides.footerNote, 500),
    whatsappNumber: cleanStr(
      rawOverrides.whatsappNumber || env?.WHATSAPP_NUMBER || "",
      30,
    ),
    contactEmail: cleanStr(rawOverrides.contactEmail, 160),
    donationAppealTitle: cleanStr(rawOverrides.donationAppealTitle, 160),
    donationAppealBody: cleanStr(rawOverrides.donationAppealBody, 1000),
  };

  const governance = {
    paymentThreshold: Number(s.payment_threshold || 50000),
    taxExempt: s.tax_exempt === "true",
    taxRegistration: cleanStr(s.tax_registration, 120),
  };

  const pages = sanitizeSitePages(safeJson(s.site_pages, {}));

  return {
    donation: {
      enabled,
      bankDetails: formattedBank,
      bank,
      registrationNoteEnabled: bank.registrationNoteEnabled,
      registrationNote: bank.registrationNote,
      methods: ["bank"],
      notice:
        "Transfers are confirmed manually. A pledge is a reminder, not an automatic debit.",
    },
    ilmaDonationsOpen,
    banners,
    overrides,
    pages,
    governance,
    pageKeys: PAGE_KEYS,
    builtinSections: BUILTIN_SECTIONS,
  };
}

export async function siteCms({
  path,
  method,
  db,
  user,
  roles,
  env,
  request,
  url,
  cors = {},
  json,
  fail,
  body,
  id,
}) {
  if (path === "/public/bank-qr" && method === "GET") {
    const row = await db
      .prepare("SELECT mime, data, updated_at FROM site_media WHERE key='bank_qr'")
      .first()
      .catch(() => null);
    if (!row || !row.data) fail("Payment QR code has not been uploaded yet.", 404);
    const bytes =
      row.data instanceof Uint8Array
        ? row.data
        : new Uint8Array(Array.isArray(row.data) ? row.data : row.data);
    const ext = QR_MIME_EXT[row.mime] || "png";
    const download = url?.searchParams?.get("download") === "1";
    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": row.mime,
        "Cache-Control": "no-store",
        ...(download
          ? {
              "Content-Disposition": `attachment; filename="ihya-e-islam-donation-qr.${ext}"`,
            }
          : {}),
        ...cors,
      },
    });
  }

  if (path.startsWith("/public/media/") && method === "GET") {
    const mediaKey = decodeURIComponent(path.slice("/public/media/".length));
    if (!/^media-[a-z0-9-]{8,64}$/i.test(mediaKey))
      fail("Media item not found.", 404);
    const row = await db
      .prepare("SELECT mime, data FROM site_media WHERE key=?")
      .bind(mediaKey)
      .first()
      .catch(() => null);
    if (!row || !row.data) fail("Media item not found.", 404);
    const bytes =
      row.data instanceof Uint8Array
        ? row.data
        : new Uint8Array(Array.isArray(row.data) ? row.data : row.data);
    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": row.mime,
        "Cache-Control": "public, max-age=31536000, immutable",
        ...cors,
      },
    });
  }

  if (path === "/public/site-config" && method === "GET") {
    const cfg = await getSiteConfig(db, env);
    return json({
      donation: cfg.donation,
      ilmaDonationsOpen: cfg.ilmaDonationsOpen,
      banners: cfg.banners,
      overrides: cfg.overrides,
      pages: cfg.pages,
    });
  }

  if (!path.startsWith("/admin/ihya")) return null;

  if (!user) fail("Please sign in with your Ihya-e-Islam administrator account.", 401);
  if (!permitted(roles, []))
    fail("You do not have Ihya-e-Islam administrator access.", 403);

  const sub = path.slice("/admin/ihya".length) || "/";

  if (sub === "/overview" && method === "GET") {
    const cfg = await getSiteConfig(db, env);
    const [
      donationsRows,
      resourcesRows,
      staffRows,
      membersRows,
      membersCount,
      recordsCounts,
      inquiriesRows,
      suggestionsRows,
    ] = await Promise.all([
      db
        .prepare(
          "SELECT r.id, r.user_id, r.data, r.status, r.created_at, dr.mime AS receipt_mime FROM records r LEFT JOIN donation_receipts dr ON dr.record_id = r.id WHERE r.kind='donation' ORDER BY r.created_at DESC LIMIT 60",
        )
        .all(),
      db.prepare("SELECT * FROM resources ORDER BY active DESC, id").all(),
      db
        .prepare(
          "SELECT u.id, u.email, u.name, u.role as base_role, GROUP_CONCAT(sr.role) as staff_roles FROM users u LEFT JOIN staff_roles sr ON sr.user_id=u.id WHERE u.role='admin' OR sr.role IS NOT NULL GROUP BY u.id ORDER BY u.name",
        )
        .all(),
      db
        .prepare(
          "SELECT u.id, u.email, u.name, u.role as base_role, u.created_at, GROUP_CONCAT(sr.role) as staff_roles FROM users u LEFT JOIN staff_roles sr ON sr.user_id=u.id GROUP BY u.id ORDER BY u.created_at DESC LIMIT 200",
        )
        .all(),
      db.prepare("SELECT COUNT(*) as c FROM users").first(),
      db
        .prepare("SELECT kind, status, COUNT(*) as c FROM records GROUP BY kind, status")
        .all(),
      db
        .prepare(
          "SELECT id, data, status, created_at FROM records WHERE kind='contact' ORDER BY created_at DESC LIMIT 30",
        )
        .all(),
      db
        .prepare(
          "SELECT id, data, status, created_at FROM records WHERE kind='suggestion' ORDER BY created_at DESC LIMIT 30",
        )
        .all(),
    ]);

    const unpack = (row) => ({
      ...row,
      data: safeJson(row.data, {}),
    });

    const donations = donationsRows.results.map((row) => {
      const unpacked = unpack(row);
      const hasReceipt = Boolean(row.receipt_mime || unpacked.data?.hasReceipt);
      if (unpacked.data && "receiptTokenHash" in unpacked.data) {
        delete unpacked.data.receiptTokenHash;
      }
      return {
        ...unpacked,
        hasReceipt,
        receiptUrl: hasReceipt
          ? `/api/admin/ihya/donations/${encodeURIComponent(row.id)}/receipt`
          : "",
      };
    });
    const pendingDonations = donations.filter(
      (d) => d.status === "awaiting_transfer",
    ).length;
    const confirmedDonations = donations.filter(
      (d) => d.status === "confirmed",
    ).length;

    return json({
      user: { id: user.id, name: user.name, email: user.email, roles },
      config: cfg,
      stats: {
        members: membersCount?.c || 0,
        totalDonations: donations.length,
        pendingDonations,
        confirmedDonations,
        activeResources: resourcesRows.results.filter((r) => r.active).length,
        inquiries: inquiriesRows.results.length,
        suggestions: suggestionsRows.results.length,
        recordsByKind: recordsCounts.results,
      },
      donations,
      resources: resourcesRows.results.map(unpack),
      staff: staffRows.results.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        roles: [
          ...new Set([
            ...(r.base_role === "admin" ? ["admin"] : []),
            ...(r.staff_roles ? r.staff_roles.split(",").filter(Boolean) : []),
          ]),
        ],
      })),
      members: membersRows.results.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        created_at: r.created_at,
        roles: [
          ...new Set([
            ...(r.base_role === "admin" ? ["admin"] : []),
            ...(r.staff_roles ? r.staff_roles.split(",").filter(Boolean) : []),
          ]),
        ],
      })),
      inquiries: inquiriesRows.results.map(unpack),
      suggestions: suggestionsRows.results.map(unpack),
    });
  }

  if (sub === "/media" && (method === "POST" || method === "PUT")) {
    const rawMime = (request.headers.get("content-type") || "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    if (!QR_MIME_EXT[rawMime]) {
      fail("Upload a PNG, JPEG, or WebP image.");
    }
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > QR_MAX_BYTES) {
      fail("Image must be 2 MB or smaller.", 413);
    }
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (!bytes.length || bytes.length > QR_MAX_BYTES) {
      fail("Image must be between 1 byte and 2 MB.", 413);
    }
    if (!matchesImageMagic(bytes, rawMime)) {
      fail("The uploaded file does not match a valid PNG, JPEG, or WebP image.");
    }
    const mediaKey = "media-" + id();
    const updatedAt = new Date().toISOString();
    await db
      .prepare(
        "INSERT INTO site_media(key, mime, size, data, updated_at) VALUES(?, ?, ?, ?, ?)",
      )
      .bind(mediaKey, rawMime, bytes.length, bytes, updatedAt)
      .run();
    await audit(db, user.id, "ihya.media.upload", mediaKey, {
      mime: rawMime,
      size: bytes.length,
    });
    return json(
      {
        ok: true,
        key: mediaKey,
        url: `/api/public/media/${mediaKey}`,
        mime: rawMime,
        size: bytes.length,
      },
      201,
    );
  }

  if (sub.startsWith("/media/") && method === "DELETE") {
    const mediaKey = decodeURIComponent(sub.slice("/media/".length));
    if (!/^media-[a-z0-9-]{8,64}$/i.test(mediaKey))
      fail("Invalid media key.", 400);
    await db.prepare("DELETE FROM site_media WHERE key=?").bind(mediaKey).run();
    await audit(db, user.id, "ihya.media.delete", mediaKey);
    return json({ ok: true });
  }

  if (sub === "/pages" && method === "PUT") {
    const b = await body();
    const cleaned = sanitizeSitePages(b.pages);
    await upsertSetting(db, "site_pages", JSON.stringify(cleaned));
    await audit(db, user.id, "ihya.pages.update", "settings", {
      pageCount: Object.keys(cleaned).length,
    });
    return json({ ok: true, pages: cleaned });
  }

  if (sub === "/bank-qr" && (method === "POST" || method === "PUT")) {
    const rawMime = (request.headers.get("content-type") || "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    if (!QR_MIME_EXT[rawMime]) {
      fail("Upload a PNG, JPEG, or WebP QR code image.");
    }
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > QR_MAX_BYTES) {
      fail("QR code image must be 2 MB or smaller.", 413);
    }
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (!bytes.length || bytes.length > QR_MAX_BYTES) {
      fail("QR code image must be between 1 byte and 2 MB.", 413);
    }
    if (!matchesImageMagic(bytes, rawMime)) {
      fail("The uploaded file does not match a valid PNG, JPEG, or WebP image.");
    }
    const updatedAt = new Date().toISOString();
    await db
      .prepare(
        "INSERT INTO site_media(key, mime, size, data, updated_at) VALUES('bank_qr', ?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET mime=excluded.mime, size=excluded.size, data=excluded.data, updated_at=excluded.updated_at",
      )
      .bind(rawMime, bytes.length, bytes, updatedAt)
      .run();
    await audit(db, user.id, "ihya.bank_qr.upload", "site_media", {
      mime: rawMime,
      size: bytes.length,
    });
    const v = encodeURIComponent(updatedAt);
    return json({
      ok: true,
      hasQr: true,
      qrUrl: `/api/public/bank-qr?v=${v}`,
      qrDownloadUrl: `/api/public/bank-qr?download=1&v=${v}`,
      qrUpdatedAt: updatedAt,
    });
  }

  if (sub === "/bank-qr" && method === "DELETE") {
    await db.prepare("DELETE FROM site_media WHERE key='bank_qr'").run();
    await audit(db, user.id, "ihya.bank_qr.delete", "site_media");
    return json({
      ok: true,
      hasQr: false,
      qrUrl: "",
      qrDownloadUrl: "",
      qrUpdatedAt: "",
    });
  }

  if (sub === "/bank" && method === "PUT") {
    const b = await body();
    const updates = [
      ["bank_enabled", b.enabled === false ? "false" : "true"],
      ["bank_name", cleanStr(b.bankName, 160)],
      ["bank_account_title", cleanStr(b.accountTitle, 160)],
      ["bank_iban", cleanStr(b.iban, 64).replace(/\s+/g, "").toUpperCase()],
      ["bank_branch", cleanStr(b.branch, 160)],
      ["bank_instructions", cleanStr(b.instructions, 600)],
      [
        "bank_registration_note_enabled",
        b.registrationNoteEnabled === false ? "false" : "true",
      ],
      ["bank_registration_note", cleanStr(b.registrationNote, 1000)],
    ];
    if (b.ilmaDonationsOpen !== undefined) {
      updates.push([
        "ilma_donations_open",
        b.ilmaDonationsOpen ? "true" : "false",
      ]);
    }
    for (const [k, v] of updates) await upsertSetting(db, k, v);
    await audit(db, user.id, "ihya.bank.update", "settings");
    const cfg = await getSiteConfig(db, env);
    return json({
      ok: true,
      donation: cfg.donation,
      ilmaDonationsOpen: cfg.ilmaDonationsOpen,
    });
  }

  if (sub === "/banners" && method === "PUT") {
    const b = await body();
    const input = b.banners && typeof b.banners === "object" ? b.banners : {};
    const cleaned = {};
    for (const [k, v] of Object.entries(input)) {
      if (!VALID_PAGE_KEYS.has(k) || !v || typeof v !== "object") continue;
      const title = cleanStr(v.title, 160);
      const message = cleanStr(v.message, 1000);
      const linkLabel = cleanStr(v.linkLabel, 80);
      const linkHref = cleanStr(v.linkHref, 300);
      if (linkHref && !/^(#|\/|https:\/\/)/i.test(linkHref)) {
        fail("Banner link must start with #, / or https://.");
      }
      if (!title && !message && !v.enabled) continue;
      cleaned[k] = {
        enabled: Boolean(v.enabled),
        tone: VALID_TONES.has(v.tone) ? v.tone : "yellow",
        title,
        message,
        linkLabel,
        linkHref,
      };
    }
    await upsertSetting(db, "site_banners", JSON.stringify(cleaned));
    await audit(db, user.id, "ihya.banners.update", "settings");
    return json({ ok: true, banners: cleaned });
  }

  if (sub === "/overrides" && method === "PUT") {
    const b = await body();
    const input =
      b.overrides && typeof b.overrides === "object" ? b.overrides : {};
    const cleaned = {
      heroTitle: cleanStr(input.heroTitle, 200),
      heroSubtitle: cleanStr(input.heroSubtitle, 600),
      tagline: cleanStr(input.tagline, 200),
      footerNote: cleanStr(input.footerNote, 500),
      whatsappNumber: cleanStr(input.whatsappNumber, 30).replace(/[^\d+]/g, ""),
      contactEmail: cleanStr(input.contactEmail, 160),
      donationAppealTitle: cleanStr(input.donationAppealTitle, 160),
      donationAppealBody: cleanStr(input.donationAppealBody, 1000),
    };
    await upsertSetting(db, "site_overrides", JSON.stringify(cleaned));
    if (b.governance && typeof b.governance === "object") {
      if (b.governance.paymentThreshold !== undefined) {
        const th = Number(b.governance.paymentThreshold);
        if (!Number.isFinite(th) || th <= 0 || th > 10000000)
          fail("Invalid payment threshold.");
        await upsertSetting(db, "payment_threshold", String(th));
      }
      if (b.governance.taxExempt !== undefined) {
        await upsertSetting(
          db,
          "tax_exempt",
          b.governance.taxExempt ? "true" : "false",
        );
      }
      if (b.governance.taxRegistration !== undefined) {
        await upsertSetting(
          db,
          "tax_registration",
          cleanStr(b.governance.taxRegistration, 120),
        );
      }
    }
    await audit(db, user.id, "ihya.overrides.update", "settings");
    const cfg = await getSiteConfig(db, env);
    return json({
      ok: true,
      overrides: cfg.overrides,
      governance: cfg.governance,
    });
  }

  if (
    sub.startsWith("/donations/") &&
    sub.endsWith("/receipt") &&
    method === "GET"
  ) {
    const donationId = decodeURIComponent(
      sub.slice("/donations/".length, -"/receipt".length),
    );
    const row = await db
      .prepare(
        "SELECT mime, data FROM donation_receipts WHERE record_id=?",
      )
      .bind(donationId)
      .first()
      .catch(() => null);
    if (!row || !row.data) fail("No receipt image uploaded for this donation.", 404);
    const bytes =
      row.data instanceof Uint8Array
        ? row.data
        : new Uint8Array(Array.isArray(row.data) ? row.data : row.data);
    const ext = QR_MIME_EXT[row.mime] || "png";
    const download = url?.searchParams?.get("download") === "1";
    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": row.mime,
        "Cache-Control": "no-store",
        ...(download
          ? {
              "Content-Disposition": `attachment; filename="donation-receipt-${donationId}.${ext}"`,
            }
          : {}),
        ...cors,
      },
    });
  }

  if (sub.startsWith("/donations/") && method === "DELETE") {
    const donationId = decodeURIComponent(sub.slice("/donations/".length));
    const row = await db
      .prepare("SELECT id, status FROM records WHERE id=? AND kind='donation'")
      .bind(donationId)
      .first();
    if (!row) fail("Donation record not found.", 404);
    if (row.status !== "cancelled")
      fail("Only cancelled donations can be deleted.");
    await db
      .prepare("DELETE FROM records WHERE id=? AND kind='donation' AND status='cancelled'")
      .bind(donationId)
      .run();
    await audit(db, user.id, "ihya.donation.delete", donationId);
    return json({ ok: true, id: donationId });
  }

  if (sub.startsWith("/donations/") && method === "PATCH") {
    const donationId = decodeURIComponent(sub.slice("/donations/".length));
    const b = await body();
    const status = cleanStr(b.status, 40);
    if (!["confirmed", "awaiting_transfer", "cancelled"].includes(status))
      fail("Invalid donation status.");
    const row = await db
      .prepare("SELECT id, data FROM records WHERE id=? AND kind='donation'")
      .bind(donationId)
      .first();
    if (!row) fail("Donation record not found.", 404);
    const data = safeJson(row.data, {});
    if (b.bankReference !== undefined) {
      data.reconciliationReference = cleanStr(b.bankReference, 200);
    }
    await db
      .prepare("UPDATE records SET status=?, data=? WHERE id=?")
      .bind(status, JSON.stringify(data), donationId)
      .run();
    await audit(db, user.id, "ihya.donation.reconcile", donationId, { status });
    return json({ ok: true, id: donationId, status, data });
  }

  if (sub === "/resources" && method === "POST") {
    const b = await body();
    const kind = ["event", "course", "shift"].includes(b.kind)
      ? b.kind
      : "event";
    const title = cleanStr(b.title, 160);
    const description = cleanStr(b.description, 1000);
    if (!title || !description) fail("Title and description are required.");
    const rid = id();
    const data = {
      title,
      description,
      date: cleanStr(b.date, 80),
      location: cleanStr(b.location, 160),
    };
    await db
      .prepare("INSERT INTO resources(id, kind, data, active) VALUES(?, ?, ?, 1)")
      .bind(rid, kind, JSON.stringify(data))
      .run();
    await audit(db, user.id, "ihya.resource.create", rid);
    return json({ ok: true, id: rid, kind, data, active: 1 }, 201);
  }

  if (sub.startsWith("/resources/") && method === "PATCH") {
    const rid = decodeURIComponent(sub.slice("/resources/".length));
    const b = await body();
    const row = await db
      .prepare("SELECT * FROM resources WHERE id=?")
      .bind(rid)
      .first();
    if (!row) fail("Resource not found.", 404);
    const existing = safeJson(row.data, {});
    const nextData = {
      ...existing,
      ...(b.title !== undefined ? { title: cleanStr(b.title, 160) } : {}),
      ...(b.description !== undefined
        ? { description: cleanStr(b.description, 1000) }
        : {}),
      ...(b.date !== undefined ? { date: cleanStr(b.date, 80) } : {}),
      ...(b.location !== undefined
        ? { location: cleanStr(b.location, 160) }
        : {}),
    };
    const active = b.active !== undefined ? (b.active ? 1 : 0) : row.active;
    await db
      .prepare("UPDATE resources SET data=?, active=? WHERE id=?")
      .bind(JSON.stringify(nextData), active, rid)
      .run();
    await audit(db, user.id, "ihya.resource.update", rid);
    return json({ ok: true, id: rid, data: nextData, active });
  }

  if (sub === "/staff" && method === "POST") {
    const b = await body();
    const targetEmail = cleanStr(b.email, 254).toLowerCase();
    const role = cleanStr(b.role, 40);
    if (!targetEmail || !VALID_STAFF_ROLES.has(role))
      fail("Valid email and staff role are required.");
    const target = await db
      .prepare("SELECT id, email, name FROM users WHERE email=?")
      .bind(targetEmail)
      .first();
    if (!target)
      fail(
        "No Ihya-e-Islam account found with that email. The user must register on Ihya-e-Islam first.",
        404,
      );
    await db
      .prepare("INSERT OR IGNORE INTO staff_roles(user_id, role) VALUES(?, ?)")
      .bind(target.id, role)
      .run();
    await audit(db, user.id, "ihya.staff.grant", target.id, { role });
    return json({ ok: true, user: target, role });
  }

  if (sub === "/staff" && method === "DELETE") {
    const b = await body();
    const targetUserId = cleanStr(b.userId, 100);
    const role = cleanStr(b.role, 40);
    if (!targetUserId || !VALID_STAFF_ROLES.has(role))
      fail("Valid userId and role are required.");
    if (targetUserId === user.id && (role === "admin" || role === "chairman"))
      fail("You cannot revoke your own administrator role.");
    await db
      .prepare("DELETE FROM staff_roles WHERE user_id=? AND role=?")
      .bind(targetUserId, role)
      .run();
    if (role === "admin") {
      await db
        .prepare("UPDATE users SET role='member' WHERE id=? AND role='admin'")
        .bind(targetUserId)
        .run();
    }
    await audit(db, user.id, "ihya.staff.revoke", targetUserId, { role });
    return json({ ok: true });
  }

  fail("Unknown Ihya-e-Islam admin endpoint.", 404);
}
