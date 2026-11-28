import { env } from "../config/env.js";
import { hashPassword } from "../utils/crypto.js";
import { UserModel } from "../models/User.js";
import { LocaleConfigModel } from "../models/LocaleConfig.js";
import { CategoryModel } from "../models/Category.js";
import { ProductModel } from "../models/Product.js";
import { CompanySettingModel } from "../models/CompanySetting.js";
import { UrlRuleModel } from "../models/UrlRule.js";

const SEED_LOCALES = [
  { code: "en", name: "English", nativeName: "English", dir: "ltr", hreflang: "en", isDefault: true, sortOrder: 1 },
  { code: "fr", name: "French", nativeName: "Français", dir: "ltr", hreflang: "fr", isDefault: false, sortOrder: 2 },
  { code: "ar", name: "Arabic", nativeName: "العربية", dir: "rtl", hreflang: "ar", isDefault: false, sortOrder: 3 },
  { code: "es", name: "Spanish", nativeName: "Español", dir: "ltr", hreflang: "es", isDefault: false, sortOrder: 4 },
];

const SEED_CATEGORIES = [
  {
    slug: "chiffon",
    sortOrder: 1,
    pattern: "chiffon",
    listedQualities: ["Hi-Multi Chiffon", "Weightless Chiffon", "60 Gram Chiffon", "Dani Chiffon", "Satin Chiffon", "Nylon Chiffon"],
    translations: {
      en: { name: "Chiffon Fabrics", shortTagline: "Hi-Multi, Weightless, 60 Gram, Dani, Satin Chiffon & Nylon Chiffon", intro: "Lightweight sheer and semi-sheer woven chiffon qualities supplied in solid-dyed and printable finishes for scarves, modest fashion, embroidery bases and layered apparel." },
      fr: { name: "Tissus Mousseline (Chiffon)", shortTagline: "Hi-Multi, Weightless, 60 Gram, Dani, Satin Mousseline & Nylon", intro: "Qualités de tissu mousseline (chiffon) légères, teintes unies ou prêtes pour impression." },
      ar: { name: "أقمشة الشيفون", shortTagline: "هاي-ملتي، ويتليس، 60 غرام، داني، ساتان شيفون ونايلون شيفون", intro: "خامات شيفون منسوجة خفيفة الوزن متوفرة بألوان سادة وقابلة للطباعة للأوشحة والحجاب والتطريز." },
      es: { name: "Tejidos Chiffon (Gasa)", shortTagline: "Hi-Multi, Weightless, 60 Gram, Dani, Satin Chiffon y Nylon Chiffon", intro: "Calidades ligeras de gasa chiffon teñidas en liso o preparadas para estampación." },
    },
  },
  {
    slug: "crepe",
    sortOrder: 2,
    pattern: "crepe",
    listedQualities: ["American Crepe", "French Crepe", "Moss Crepe", "Satin Crepe", "Viscose Natural Crepe"],
    translations: {
      en: { name: "Crepe Fabrics", shortTagline: "American, French, Moss, Satin Crepe & Viscose Natural Crepe", intro: "Textured pebble-hand woven crepes engineered for graceful drape across dresses, robes, embroidery and modest outerwear." },
      fr: { name: "Tissus Crêpe", shortTagline: "Crêpe Américain, Français, Moss, Satin Crêpe & Viscose Naturel", intro: "Tissus crêpe au toucher grainé offrant un drapé fluide." },
      ar: { name: "أقمشة الكريب", shortTagline: "كريب أمريكي، فرنسي، موس، ساتان كريب وفيسكوز ناتشورال كريب", intro: "أقمشة كريب منسوجة بملمس مميز وانسيابية عالية للفساتين والأرواب والعبايات." },
      es: { name: "Tejidos Crepé", shortTagline: "Crepé Americano, Francés, Moss, Satén Crepé y Viscosa Natural", intro: "Tejidos crepé con caída fluida para vestidos, túnicas y moda modesta." },
    },
  },
  {
    slug: "satin",
    sortOrder: 3,
    pattern: "satin",
    listedQualities: ["Japanese Satin Crepe", "Moss Satin", "Dull Satin", "Satin Plain"],
    translations: {
      en: { name: "Satin Fabrics", shortTagline: "Japanese Satin Crepe, Moss Satin, Dull Satin & Satin Plain", intro: "Lustrous and matte-finish satin woven fabrics designed for apparel, nightwear, robes and traditional occasion garments." },
      fr: { name: "Tissus Satin", shortTagline: "Japanese Satin Crepe, Moss Satin, Satin Mat & Satin Uni", intro: "Tissus satin brillants et mats conçus pour l'habillement et les tenues traditionnelles." },
      ar: { name: "أقمشة الساتان", shortTagline: "كريب ساتان ياباني، موس ساتان، ساتان مطفي وساتان سادة", intro: "أقمشة ساتان بلمعة ناعمة أو مطفية للملابس وملابس النوم والأرواب والأزياء التقليدية." },
      es: { name: "Tejidos Satén", shortTagline: "Satin Crepé Japonés, Moss Satin, Satén Mate y Satén Liso", intro: "Tejidos de satén con brillo sutil o acabado mate para vestidos, batas y lencería." },
    },
  },
  {
    slug: "georgette",
    sortOrder: 4,
    pattern: "georgette",
    listedQualities: ["Russian Georgette", "Lion Georgette", "Uniform Georgette"],
    translations: {
      en: { name: "Georgette Fabrics", shortTagline: "Russian Georgette, Lion Georgette & Uniform Georgette", intro: "High-twist resilient georgette qualities for dresses, sarees, dupattas and uniform wear." },
      fr: { name: "Tissus Georgette", shortTagline: "Georgette Russe, Lion Georgette & Georgette Uniforme", intro: "Tissus georgette haute torsion alliant respirabilité et résistance." },
      ar: { name: "أقمشة الجورجيت", shortTagline: "جورجيت روسي، ليون جورجيت وجورجيت الزي الموحد", intro: "أقمشة جورجيت عالية الفتل للفساتين والساري والدوباتا والزي الموحد." },
      es: { name: "Tejidos Georgette", shortTagline: "Georgette Ruso, Lion Georgette y Georgette para Uniformes", intro: "Georgettes de alta torsión para vestidos, saris, dupattas y uniformes." },
    },
  },
  {
    slug: "voile",
    sortOrder: 5,
    pattern: "voile",
    listedQualities: ["Cotton Feel Voile"],
    verifiedNote: {
      en: "Note: 'Cotton Feel' describes tactile handfeel; exact fibre composition is published in technical specifications.",
      fr: "Note : « Toucher Coton » décrit le toucher ; la composition exacte figure dans la fiche technique.",
      ar: "ملاحظة: يشير الملمس القطني إلى نعومة القماش؛ وتُذكر تركيبة الألياف الحقيقية في المواصفات الفنية.",
      es: "Nota: 'Tacto Algodón' describe el acabado táctil; la composición real se especifica en cada ficha.",
    },
    translations: {
      en: { name: "Voile Fabrics", shortTagline: "Cotton Feel Voile (actual fibre composition specified per quality)", intro: "Breathable, soft-touch voile qualities crafted for headwear, scarves, hijabs and Shaylas." },
      fr: { name: "Tissus Voile", shortTagline: "Voile Toucher Coton", intro: "Voiles respirants au toucher doux pour foulards, hijabs et shaylas." },
      ar: { name: "أقمشة الفوال", shortTagline: "فوال بملمس قطني", intro: "أقمشة فوال ناعمة ومريحة لأغطية الرأس والأوشحة والحجاب والشيلات." },
      es: { name: "Tejidos Voile", shortTagline: "Voile Tacto Algodón", intro: "Tejidos voile transpirables y suaves para pañuelos, hijabs y shaylas." },
    },
  },
  {
    slug: "metallic-jacquard",
    sortOrder: 6,
    pattern: "metallic-jacquard",
    listedQualities: ["Metallic Chiffon Jacquard", "Metallic Satin Jacquard", "Roto / Zari / Lurex Qualities (verified)"],
    translations: {
      en: { name: "Metallic Jacquard", shortTagline: "Metallic Chiffon, Metallic Satin & Verified Roto / Zari / Lurex Weaves", intro: "Decorative woven jacquard designs incorporating verified metallic-effect yarns." },
      fr: { name: "Jacquard Métallique", shortTagline: "Mousseline Métallique, Satin Métallique & Roto/Zari/Lurex", intro: "Tissus jacquard décoratifs intégrant des fils à effet métallique." },
      ar: { name: "جاكار معدني (ميتاليك)", shortTagline: "شيفون معدني، ساتان معدني وخيوط روتو / زاري / لوريكس", intro: "تصاميم جاكار منسوجة مزخرفة بخيوط ذات تأثير معدني." },
      es: { name: "Jacquard Metálico", shortTagline: "Chiffon Metálico, Satén Metálico y Roto / Zari / Lurex", intro: "Diseños jacquard tejidos con hilos de efecto metálico verificados." },
    },
  },
  {
    slug: "self-jacquard",
    sortOrder: 7,
    pattern: "self-jacquard",
    listedQualities: ["Self-Patterned Chiffon Jacquard", "Self-Patterned Satin Jacquard", "French Crepe Self Jacquard"],
    translations: {
      en: { name: "Self Jacquard", shortTagline: "Self-Patterned Chiffon, Satin & French Crepe Jacquard", intro: "Subtle tone-on-tone woven motifs integrated into chiffon, satin and French crepe constructions." },
      fr: { name: "Jacquard Ton sur Ton (Self Jacquard)", shortTagline: "Mousseline, Satin & Crêpe Français Jacquard ton sur ton", intro: "Motifs tissés ton sur ton intégrés aux bases mousseline, satin et crêpe français." },
      ar: { name: "جاكار سادة (سيلف جاكار)", shortTagline: "شيفون منقوش ذاتياً، ساتان جاكار وكريب فرنسي جاكار", intro: "نقوش منسوجة بنفس اللون مدمجة في نسيج الشيفون والساتان والكريب الفرنسي." },
      es: { name: "Jacquard Liso (Self Jacquard)", shortTagline: "Chiffon, Satén y Crepé Francés con diseño Self Jacquard", intro: "Motivos tejidos tono sobre tono integrados en gasa, satén y crepé francés." },
    },
  },
  {
    slug: "viscose-rayon",
    sortOrder: 8,
    pattern: "viscose",
    listedQualities: ["LIVA Rayon (licence verified)", "Spun Viscose", "Viscose Natural Crepe", "Digitally Printed Viscose Qualities"],
    translations: {
      en: { name: "Viscose / Rayon", shortTagline: "LIVA Rayon (verified), Spun Viscose, Natural Crepe & Digital Print Qualities", intro: "Breathable viscose and spun rayon woven qualities engineered for high dye absorption and digital printing." },
      fr: { name: "Viscose / Rayonne", shortTagline: "Rayonne LIVA, Viscose Filée, Crêpe Naturel & Qualités Imprimées", intro: "Tissus en viscose et rayonne respirants adaptés à l'impression numérique." },
      ar: { name: "فيسكوز / رايون", shortTagline: "رايون LIVA، فيسكوز مغزول، كريب طبيعي وخامات الطباعة الرقمية", intro: "أقمشة فيسكوز ورايون مثالية للطباعة الرقمية والملابس الصيفية." },
      es: { name: "Viscosa / Rayón", shortTagline: "Rayón LIVA, Viscosa Hilada, Crepé Natural y Estampación Digital", intro: "Tejidos de viscosa y rayón transpirables para estampación digital." },
    },
  },
  {
    slug: "nylon",
    sortOrder: 9,
    pattern: "nylon",
    listedQualities: ["Nylon Chiffon", "Nylon Dupatta Fabric", "Nylon Mesh / Filter Fabric"],
    translations: {
      en: { name: "Nylon Fabrics", shortTagline: "Nylon Chiffon, Nylon Dupatta Fabric & Nylon Mesh / Filter Fabric", intro: "High-tenacity nylon woven fabrics including crisp dupatta bases, sheer chiffon and mesh." },
      fr: { name: "Tissus Nylon", shortTagline: "Mousseline Nylon, Tissu Dupatta Nylon & Maille / Filtre Nylon", intro: "Tissus en nylon haute ténacité incluant mousseline, bases dupattas et mailles." },
      ar: { name: "أقمشة النايلون", shortTagline: "شيفون نايلون، قماش دوباتا نايلون وشبك نايلون", intro: "أقمشة نايلون عالية المتانة تشمل شيفون النايلون وأقمشة الدوباتا والشبك." },
      es: { name: "Tejidos de Nylon", shortTagline: "Chiffon de Nylon, Tejido para Dupatta y Malla / Filtro de Nylon", intro: "Tejidos de nylon de alta tenacidad para dupatta, chiffon y malla." },
    },
  },
  {
    slug: "dobby-chanderi",
    sortOrder: 10,
    pattern: "dobby",
    listedQualities: ["PV Dobby", "PV Chanderi Dobby", "Chanderi Chiffon", "Tissue Chiffon"],
    translations: {
      en: { name: "Dobby & Chanderi", shortTagline: "PV Dobby, PV Chanderi Dobby, Chanderi Chiffon & Tissue Chiffon", intro: "Micro-geometric dobby textures and crisp, translucent Chanderi & tissue constructions." },
      fr: { name: "Dobby & Chanderi", shortTagline: "PV Dobby, PV Chanderi Dobby, Chanderi Mousseline & Tissue Mousseline", intro: "Textures dobby micro-géométriques et étoffes Chanderi & Tissue." },
      ar: { name: "دوبي وتشانديري", shortTagline: "بي في دوبي، بي في تشانديري دوبي، تشانديري شيفون وتيشو شيفون", intro: "أنسجة دوبي هندسية دقيقة وخامات تشانديري وتيشو شبه شفافة." },
      es: { name: "Dobby y Chanderi", shortTagline: "PV Dobby, PV Chanderi Dobby, Chanderi Chiffon y Tissue Chiffon", intro: "Texturas dobby geométricas y construcciones Chanderi y Tissue." },
    },
  },
  {
    slug: "slub-linen-look",
    sortOrder: 11,
    pattern: "slub",
    listedQualities: ["Linen Slub", "Poly Linen Slub", "Poly Linen"],
    translations: {
      en: { name: "Slub & Linen-Look", shortTagline: "Linen Slub, Poly Linen Slub & Poly Linen (verified fibre content)", intro: "Natural-look irregular slub yarns offering crisp tailoring texture and consistent bulk dyeability." },
      fr: { name: "Slub & Aspect Lin", shortTagline: "Linen Slub, Poly Linen Slub & Poly Lin", intro: "Fils flammés à l'aspect lin naturel offrant tenue structurée." },
      ar: { name: "سلاب وإيحاء الكتان", shortTagline: "لينين سلاب، بولي لينين سلاب وبولي لينين", intro: "خيوط سلاب بمظهر كتان طبيعي وثبات الصباغة في كميات الجملة." },
      es: { name: "Slub y Efecto Lino", shortTagline: "Linen Slub, Poly Linen Slub y Poly Linen", intro: "Hilados slub de textura orgánica para pedidos mayoristas." },
    },
  },
  {
    slug: "specialty",
    sortOrder: 12,
    pattern: "specialty",
    listedQualities: ["Sofelene", "Sapphire", "Saffron Plus", "Honey Silk", "Rich Look", "Semi Lazer"],
    translations: {
      en: { name: "Specialty Fabrics", shortTagline: "Sofelene, Sapphire, Saffron Plus, Honey Silk, Rich Look & Semi Lazer", intro: "Proprietary and signature Surat trade qualities crafted for distinct surface sheen and handfeel." },
      fr: { name: "Tissus Spéciaux", shortTagline: "Sofelene, Sapphire, Saffron Plus, Honey Silk, Rich Look & Semi Lazer", intro: "Qualités exclusives de Surat conçues pour des touchers et tombés spécifiques." },
      ar: { name: "أقمشة خاصة (سبيشياليتي)", shortTagline: "سوفيلين، سافاير، سافرون بلس، هوني سيلك، ريتش لوك وسيمي ليزر", intro: "خامات تجارية مميزة من سورات بلمعة وملمس خاص." },
      es: { name: "Tejidos Especiales", shortTagline: "Sofelene, Sapphire, Saffron Plus, Honey Silk, Rich Look y Semi Lazer", intro: "Calidades comerciales exclusivas de Surat." },
    },
  },
  {
    slug: "uniform-fabrics",
    sortOrder: 13,
    pattern: "uniform",
    listedQualities: ["Russian Georgette", "70x68 Georgette", "Poly Crepe Uniform Quality"],
    relatedFinishedSlugs: ["uniform-sarees", "uniform-dupattas"],
    translations: {
      en: { name: "Uniform Fabrics", shortTagline: "Russian Georgette, 70x68 Georgette & Poly Crepe Uniform Qualities", intro: "Vaibhav Silks manufactures and supplies woven fabrics for uniform applications, including Uniform Saree Fabrics and Uniform Dupatta Fabrics." },
      fr: { name: "Tissus pour Uniformes", shortTagline: "Georgette Russe, Georgette 70x68 & Poly Crêpe Uniforme", intro: "Tissus tissés pour saris et dupattas d'uniformes institutionnels." },
      ar: { name: "أقمشة الزي الموحد", shortTagline: "جورجيت روسي، جورجيت 70x68 وبولي كريب للزي الموحد", intro: "أقمشة مخصصة لساري ودوباتا الزي الموحد للمؤسسات." },
      es: { name: "Tejidos para Uniformes", shortTagline: "Georgette Ruso, Georgette 70x68 y Poly Crepé", intro: "Tejidos planos para saris y dupattas de uniforme institucional." },
    },
  },
];

const SEED_PRODUCTS = [
  {
    slug: "japanese-satin-crepe",
    canonicalCategorySlug: "satin",
    crossLinkedCategories: ["satin", "crepe"],
    tradeName: "Japanese Satin Crepe",
    sortNumber: 101,
    pattern: "satin",
    isFeaturedDemo: true,
    regionalMarkets: ["North Africa", "Gulf Region", "Domestic Wholesale"],
    translations: {
      en: {
        shortSummary: "Signature high-drape woven satin crepe suited for dresses, robes, nightwear and traditional garments.",
        description: "Vaibhav Silks offers Japanese Satin Crepe Fabric for wholesale textile buyers and garment manufacturers. Selected qualities may be used for dresses, robes, nightwear and fashion garments, including Moroccan Caftans, Gulf Jalabiyas and kimono-style robes, depending on fabric weight, width, drape and finish.",
        specs: {
          composition: "Polyester / Blended (Confirmed per approved master quality sheet)",
          gsm: "Per buyer spec / pending owner master table confirmation",
          width: "Usable & full width confirmed per quality (typically 44 in / 58 in range)",
          weave: "Satin-face woven crepe back construction",
          finish: "Solid-dyed, PFD or digitally printed",
          colours: "Custom Pantone shade dyeing & active shade card matching",
          packing: "Export-grade roll / flat-fold bale or carton packing at Surat facility",
          moq: "Wholesale & container-load MOQ confirmed on quotation",
          delivery: "Order-specific dispatch schedule per shade quantity & destination port",
        },
        applications: ["Moroccan Caftans & Takchitas", "Gulf Jalabiyas & Modest Dresses", "Kimono-Style Robes & Dressing Gowns", "Nightwear & Fashion Apparel"],
      },
      fr: {
        shortSummary: "Satin crêpe fluide pour robes, peignoirs, lingerie et tenues traditionnelles.",
        description: "Vaibhav Silks propose le tissu Japanese Satin Crepe aux acheteurs en gros et confectionneurs.",
      },
      ar: {
        shortSummary: "كريب ساتان ياباني بانسيابية عالية للفساتين والأرواب وملابس النوم.",
        description: "تقدم Vaibhav Silks قماش كريب الساتان الياباني لمشتري الأقمشة بالجملة ومصانع الملابس.",
      },
      es: {
        shortSummary: "Satén crepé japonés de caída fluida para vestidos, batas y vestimenta tradicional.",
        description: "Vaibhav Silks ofrece tejido Japanese Satin Crepe para compradores mayoristas y fabricantes.",
      },
    },
  },
  {
    slug: "hi-multi-chiffon",
    canonicalCategorySlug: "chiffon",
    crossLinkedCategories: ["chiffon"],
    tradeName: "Hi-Multi Chiffon",
    sortNumber: 102,
    pattern: "chiffon",
    isFeaturedDemo: false,
    regionalMarkets: ["Gulf Region", "North Africa", "East Africa"],
    translations: {
      en: {
        shortSummary: "Versatile sheer-soft woven chiffon widely specified for scarves, hijabs, embroidery and layered apparel.",
        description: "Hi-Multi Chiffon delivers balanced transparency, flowing drape and reliable dye uptake across bulk shade assortments.",
        specs: {
          composition: "100% Polyester (Confirmed per quality card)",
          gsm: "Confirmed per buyer requirement & master sheet",
          width: "44 in / 58 in options confirmed per order",
          weave: "Plain high-twist woven chiffon",
          finish: "Solid-dyed, PFD or printed",
          colours: "Bulk solid shades & custom lab-dips",
          packing: "Export roll or folded bale packing",
          moq: "Bulk wholesale / export MOQ on quotation",
          delivery: "Order-specific schedule upon spec confirmation",
        },
        applications: ["Scarves, Hijabs & Shaylas", "Embroidery Base", "Caftan & Jalabiya Overlays", "Somali Dirac (per spec)"],
      },
    },
  },
  {
    slug: "russian-georgette",
    canonicalCategorySlug: "georgette",
    crossLinkedCategories: ["georgette", "uniform-fabrics"],
    tradeName: "Russian Georgette",
    sortNumber: 103,
    pattern: "georgette",
    isFeaturedDemo: false,
    regionalMarkets: ["Domestic Institutional", "Gulf Region", "North Africa"],
    translations: {
      en: {
        shortSummary: "Structured, resilient georgette quality widely chosen for uniform sarees, dupattas and formal drapes.",
        description: "Russian Georgette offers dependable recovery, crisp surface grain and wash durability suited for institutional uniform sarees, dupattas and everyday apparel.",
        specs: {
          composition: "100% Polyester (Confirmed per master sheet)",
          gsm: "Confirmed per quality variant",
          width: "Confirmed per quality variant",
          weave: "High-twist georgette weave",
          finish: "Solid-dyed & printed uniform shades",
          colours: "Institutional shade matching",
          packing: "Bale / Roll / Cut-piece uniform packing",
          moq: "Bulk institutional & wholesale MOQ",
          delivery: "Order-specific schedule",
        },
        applications: ["Uniform Sarees & Dupattas", "Institutional & Corporate Uniforms", "Dresses & Abaya Overlays"],
      },
    },
  },
  {
    slug: "70x68-uniform-georgette",
    canonicalCategorySlug: "uniform-fabrics",
    crossLinkedCategories: ["uniform-fabrics", "georgette"],
    tradeName: "70x68 Uniform Georgette",
    sortNumber: 104,
    pattern: "uniform",
    isFeaturedDemo: false,
    regionalMarkets: ["Domestic Institutional", "Gulf Region"],
    translations: {
      en: {
        shortSummary: "High-endurance uniform georgette specification for institutional sarees, dupattas and bulk staff uniforms.",
        description: "70x68 Georgette is designed for repeatable shade matching and daily wash durability in schools, corporate teams and institutions.",
        specs: {
          composition: "100% Polyester (Confirmed per master sheet)",
          gsm: "Confirmed per uniform quality sheet",
          width: "44 in / 58 in uniform widths",
          weave: "70x68 reed/pick georgette construction",
          finish: "Easy-care uniform finish, solid & printed",
          colours: "Institutional Pantone & custom print repeats",
          packing: "Roll, folded lump or finished saree/dupatta packs",
          moq: "Bulk institutional MOQ on quotation",
          delivery: "Order-specific",
        },
        applications: ["Uniform Sarees", "Uniform Dupattas", "Institutional & Corporate Staff Wear"],
      },
    },
  },
];

const SEED_URL_RULES = [
  {
    sourcePath: "/en",
    targetPath: "/",
    statusCode: 301,
    ruleType: "REDIRECT",
    reason: "Canonicalize default English root path",
  },
  {
    sourcePath: "/casino-spam-placeholder",
    targetPath: null,
    statusCode: 410,
    ruleType: "GONE_SPAM",
    reason: "P0 cleanup: Return 410 Gone for legacy compromised casino URLs (never redirect spam to homepage)",
  },
];

export async function seedDatabase(): Promise<void> {
  // 1. Admin / Owner account
  await UserModel.updateOne(
    { email: env.adminDefaultEmail.toLowerCase() },
    {
      $setOnInsert: {
        email: env.adminDefaultEmail.toLowerCase(),
        name: "Vaibhav Silks Administrator",
        role: "OWNER",
        passwordHash: hashPassword(env.adminDefaultPassword),
        isActive: true,
      },
    },
    { upsert: true }
  );

  // 2. Locales
  for (const loc of SEED_LOCALES) {
    await LocaleConfigModel.updateOne(
      { code: loc.code },
      { $set: { ...loc, isActive: true } },
      { upsert: true }
    );
  }

  // 3. 13 Fabric Categories
  for (const cat of SEED_CATEGORIES) {
    await CategoryModel.updateOne(
      { slug: cat.slug },
      { $set: { ...cat, isActive: true } },
      { upsert: true }
    );
  }

  // 4. Initial Canonical Products
  for (const prod of SEED_PRODUCTS) {
    await ProductModel.updateOne(
      { slug: prod.slug },
      { $set: { ...prod, isActive: true } },
      { upsert: true }
    );
  }

  // 5. Company Profile Settings
  await CompanySettingModel.updateOne(
    { key: "company_profile" },
    {
      $set: {
        key: "company_profile",
        value: {
          brandName: "Vaibhav Silks",
          establishedYear: 1990,
          address: "580–581, Upper Ground Floor, Jash Textile Market, Ring Road, Surat – 395002, Gujarat, INDIA",
          mobile: "+91 8000123187",
          whatsapp: "+91 8000123187",
          primaryEmail: "sales@vaibhavsilks.com",
          additionalEnquiryEmail: "vaibhav@vaibhavsilks.com",
          confirmationSenderEmail: "info@vaibhavsilks.com",
          website: "www.vaibhavsilks.com",
          approvedCataloguePdfUrl: null,
        },
      },
    },
    { upsert: true }
  );

  // 6. Seed P0 / SEO URL Rules
  for (const rule of SEED_URL_RULES) {
    await UrlRuleModel.updateOne(
      { sourcePath: rule.sourcePath },
      { $setOnInsert: { ...rule, isActive: true } },
      { upsert: true }
    );
  }
}
