import { env } from "../config/env.js";
import { hashPassword } from "../utils/crypto.js";
import { UserModel } from "../models/User.js";
import { LocaleConfigModel } from "../models/LocaleConfig.js";
import { CategoryModel } from "../models/Category.js";
import { ProductModel } from "../models/Product.js";
import { CompanySettingModel } from "../models/CompanySetting.js";
import { UrlRuleModel } from "../models/UrlRule.js";
import { FinishedProductModel } from "../models/FinishedProduct.js";
import { ApplicationHubModel } from "../models/ApplicationHub.js";
import { EXTRA_SEED_PRODUCTS } from "./seed-catalog-products.js";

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
        description: "Vaibhav Silks propose le tissu Japanese Satin Crepe aux acheteurs en gros et confectionneurs. Selon le grammage, la laize, le drapé et la finition, certaines qualités conviennent aux robes, peignoirs style kimono, nuisettes, caftans marocains et jalabiyas du Golfe.",
        seoDescription: "Tissu Japanese Satin Crepe pour habillement, peignoirs et tenues traditionnelles. Fourniture en gros depuis Surat, Inde.",
        specs: {
          composition: "Polyester / Mélangé (Confirmé selon fiche technique maître)",
          gsm: "Selon cahier des charges / en attente de fiche maître",
          width: "Laize utile et totale confirmées par qualité",
          weave: "Armure satin endroit / envers crêpe tissé",
          finish: "Teint uni, prêt à teindre/imprimer (PFD) ou impression numérique",
          colours: "Teinture sur nuancier Pantone ou carte couleurs active",
          packing: "Rouleaux ou plis conditionnés en balles/cartons export à Surat",
          moq: "MOQ gros / conteneur confirmé sur devis",
          delivery: "Délai spécifique selon quantité par coloris et port de destination",
        },
        applications: [
          "Caftans & Takchitas marocains",
          "Jalabiyas du Golfe & Robes pudiques",
          "Peignoirs style kimono & Robes de chambre",
          "Lingerie de nuit & Prêt-à-porter",
        ],
      },
      ar: {
        shortSummary: "كريب ساتان ياباني بانسيابية عالية للفساتين والأرواب وملابس النوم والقفطان والجلابية.",
        description: "تقدم Vaibhav Silks قماش كريب الساتان الياباني لمشتري الأقمشة بالجملة ومصانع الملابس، ويناسب الفساتين والأرواب وملابس النوم والقفطان المغربي والجلابية الخليجية حسب الوزن والعرض والانسيابية.",
        seoDescription: "قماش كريب ساتان ياباني للملابس والأرواب والأزياء التقليدية. توريد بالجملة من Vaibhav Silks في سورات، الهند.",
        specs: {
          composition: "بوليستر / مخلوط (يؤكد حسب ملف المواصفات المعتمد)",
          gsm: "حسب مواصفة المشتري / قيد التأكيد من ملف المالك",
          width: "العرض الصافي والكامل يؤكد لكل صنف",
          weave: "نسيج بوجه ساتان وظهر كريب",
          finish: "مصبوغ سادة أو جاهز للصباغة أو مطبوع رقمياً",
          colours: "صباغة مخصصة حسب درجات بانتون أو كتالوج الألوان",
          packing: "تغليف رولات أو أثواب مطوية للتصدير في منشأتنا بسورات",
          moq: "الحد الأدنى لطلبات الجملة والحاويات يؤكد عند عرض السعر",
          delivery: "جدول التسليم يُحدد حسب الكمية وميناء الوصول",
        },
        applications: [
          "القفطان والتكشيطة المغربية",
          "الجلابية الخليجية والفساتين المحتشمة",
          "أرواب الكيمونو وملابس المنزل",
          "ملابس النوم والأزياء النسائية",
        ],
      },
      es: {
        shortSummary: "Satén crepé japonés de caída fluida para vestidos, batas y vestimenta tradicional.",
        description: "Vaibhav Silks ofrece tejido Japanese Satin Crepe para compradores mayoristas y fabricantes de prendas. Según gramaje, ancho, caída y acabado, resulta idóneo para vestidos, batas tipo kimono, caftanes marroquíes y jalabiyas del Golfo.",
        seoDescription: "Tejido Japanese Satin Crepe para vestidos, batas y vestimenta tradicional. Suministro mayorista desde Surat, India.",
        specs: {
          composition: "Poliéster / Mezcla (Confirmado según ficha técnica maestra)",
          gsm: "Según requerimiento / pendiente de ficha maestra",
          width: "Ancho útil y total confirmados por calidad",
          weave: "Ligamento satén en cara y crepé en revés",
          finish: "Teñido liso, preparado para estampación o estampado digital",
          colours: "Teñido personalizado Pantone o carta de colores activa",
          packing: "Embalaje exportación en rollos o fardos/cajas en Surat",
          moq: "MOQ mayorista / contenedor confirmado en cotización",
          delivery: "Plazo específico según cantidad por color y puerto de destino",
        },
        applications: [
          "Caftanes y Takchitas marroquíes",
          "Jalabiyas del Golfo y Vestidos",
          "Batas tipo kimono",
          "Lencería de noche y Moda femenina",
        ],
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
      fr: {
        shortSummary: "Tissu mousseline polyvalent au toucher doux pour foulards, hijabs, broderie et superpositions.",
        description: "La mousseline Hi-Multi offre une transparence équilibrée, un tombé fluide et une excellente uniformité de teinture en série.",
        seoDescription: "Tissu mousseline Hi-Multi en gros de Vaibhav Silks, Surat pour foulards, hijabs et broderie.",
        specs: {
          composition: "100% Polyester (Confirmé par fiche technique)",
          gsm: "Confirmé selon besoin acheteur et fiche maître",
          width: "Options 44 / 58 pouces confirmées par commande",
          weave: "Armure toile mousseline haute torsion",
          finish: "Teint uni, PFD ou imprimé",
          colours: "Nuances unies en gros et contre-types",
          packing: "Conditionnement export en rouleaux ou balles",
          moq: "MOQ gros / export sur devis",
          delivery: "Délai spécifique après validation technique",
        },
        applications: ["Foulards, Hijabs & Shaylas", "Support de broderie", "Sur-couches Caftan & Jalabiya", "Dirac somalien (selon specs)"],
      },
      ar: {
        shortSummary: "شيفون هاي-ملتي ناعم ومتعدد الاستخدامات للأوشحة والحجاب والتطريز والطبقات الخفيفة.",
        description: "يوفر شيفون هاي-ملتي توازناً مثالياً بين الخفة والانسيابية وثبات الألوان لطلبات الجملة.",
        seoDescription: "قماش شيفون هاي-ملتي بالجملة من Vaibhav Silks في سورات للأوشحة والحجاب والتطريز.",
        specs: {
          composition: "١٠٠٪ بوليستر (تؤكد حسب بطاقة الصنف)",
          gsm: "يؤكد حسب متطلبات المشتري والجدول الرئيسي",
          width: "خيارات عرض ٤٤ / ٥٨ بوصة حسب الطلب",
          weave: "نسيج سادة شيفون عالي الفتل",
          finish: "مصبوغ سادة أو جاهز للطباعة أو مطبوع",
          colours: "ألوان سادة بالجملة ومطابقة عينات مخبرية",
          packing: "تغليف تصدير رولات أو بالات",
          moq: "الحد الأدنى للطلب بالجملة والتصدير عند عرض السعر",
          delivery: "يُحدد موعد التسليم عند تأكيد المواصفات",
        },
        applications: ["أوشحة وحجاب وشيلات", "قماش أساس للتطريز", "طبقات القفطان والجلابية", "الديرع الصومالي (حسب المواصفات)"],
      },
      es: {
        shortSummary: "Gasa chiffon versátil de tacto suave para pañuelos, hijabs, bordado y capas.",
        description: "Hi-Multi Chiffon ofrece transparencia equilibrada, caída fluida y teñido uniforme en lotes mayoristas.",
        seoDescription: "Tejido Hi-Multi Chiffon al por mayor de Vaibhav Silks, Surat para pañuelos, hijabs y bordado.",
        specs: {
          composition: "100% Poliéster (Confirmado por ficha)",
          gsm: "Confirmado según requerimiento y ficha maestra",
          width: "Opciones de 44 / 58 pulgadas según pedido",
          weave: "Ligamento tafetán chiffon alta torsión",
          finish: "Teñido liso, PFD o estampado",
          colours: "Tonos sólidos al por mayor y muestras de laboratorio",
          packing: "Embalaje de exportación en rollos o fardos",
          moq: "MOQ mayorista / exportación bajo cotización",
          delivery: "Plazo específico al confirmar especificaciones",
        },
        applications: ["Pañuelos, Hijabs y Shaylas", "Base de bordado", "Capas para Caftán y Jalabiya", "Dirac somalí (según ficha)"],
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
      fr: {
        shortSummary: "Georgette structurée et résistante très demandée pour saris d'uniformes, dupattas et robes.",
        description: "La Georgette Russe offre tenue, grain net et durabilité au lavage pour les uniformes et le prêt-à-porter.",
        seoDescription: "Tissu Georgette Russe pour uniformes, saris et confection | Vaibhav Silks Surat.",
        specs: {
          composition: "100% Polyester (Confirmé par fiche maître)",
          gsm: "Confirmé par variante",
          width: "Confirmé par variante",
          weave: "Armure georgette haute torsion",
          finish: "Teint uni & coloris uniformes imprimés",
          colours: "Contretypage nuance institutionnelle",
          packing: "Balles / Rouleaux / Coupes uniformes",
          moq: "MOQ institutionnel & gros",
          delivery: "Délai selon commande",
        },
        applications: ["Saris & Dupattas d'uniformes", "Uniformes institutionnels", "Robes & Superpositions d'abaya"],
      },
      ar: {
        shortSummary: "جورجيت روسي متين ومطلوب لساري الزي الموحد والدوباتا والأزياء الرسمية.",
        description: "يتميز الجورجيت الروسي بثبات الشكل ومتانة الغسيل مما يجعله مثالياً لساري الزي الموحد والدوباتا.",
        seoDescription: "مصنع قماش جورجيت روسي للزي الموحد والساري والملابس | Vaibhav Silks سورات.",
        specs: {
          composition: "١٠٠٪ بوليستر (يؤكد بالجدول الرئيسي)",
          gsm: "يؤكد لكل صنف",
          width: "يؤكد لكل صنف",
          weave: "نسيج جورجيت عالي الفتل",
          finish: "أصباغ سادة ومطبوعة للزي الموحد",
          colours: "مطابقة ألوان المؤسسات والمدارس",
          packing: "تغليف بالات / رولات / قطع مقصوصة",
          moq: "الحد الأدنى للمؤسسات والجملة",
          delivery: "حسب جدول الطلب",
        },
        applications: ["ساري ودوباتا الزي الموحد", "الزي الموحد للمؤسسات", "الفساتين وطبقات العبايات"],
      },
      es: {
        shortSummary: "Georgette ruso resistente, elegido para saris de uniforme, dupattas y vestidos.",
        description: "El Georgette Ruso ofrece excelente recuperación, grano definido y durabilidad al lavado para uniformes y confección.",
        seoDescription: "Fabricante de Georgette Ruso para uniformes, saris y confección | Vaibhav Silks Surat.",
        specs: {
          composition: "100% Poliéster (Confirmado por ficha)",
          gsm: "Confirmado por variante",
          width: "Confirmado por variante",
          weave: "Ligamento georgette alta torsión",
          finish: "Teñido liso y estampados de uniforme",
          colours: "Igualación de tonos institucionales",
          packing: "Fardos / Rollos / Piezas cortadas",
          moq: "MOQ institucional y mayorista",
          delivery: "Según programación del pedido",
        },
        applications: ["Saris y Dupattas de uniforme", "Uniformes institucionales", "Vestidos y Capas de abaya"],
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
      fr: {
        shortSummary: "Georgette 70x68 résistante pour saris et dupattas d'uniformes institutionnels.",
        description: "La Georgette 70x68 est conçue pour la constance des teintes et la durabilité au lavage quotidien des uniformes.",
        seoDescription: "Tissu Georgette 70x68 pour uniformes | Vaibhav Silks Surat.",
        specs: {
          composition: "100% Polyester (Confirmé)",
          gsm: "Confirmé par fiche uniforme",
          width: "Largeurs uniformes 44 / 58 pouces",
          weave: "Construction georgette 70x68",
          finish: "Finition entretien facile pour uniformes",
          colours: "Pantone institutionnel & motifs imprimés",
          packing: "Rouleaux, coupes ou saris/dupattas finis",
          moq: "MOQ institutionnel sur devis",
          delivery: "Selon commande",
        },
        applications: ["Saris d'uniformes", "Dupattas d'uniformes", "Tenues professionnelles"],
      },
      ar: {
        shortSummary: "جورجيت 70x68 متين مخصص لساري ودوباتا الزي الموحد للمؤسسات والمدارس.",
        description: "تم تصميم جورجيت 70x68 لثبات اللون والتحمل اليومي في الزي الموحد للمدارس والشركات والضيافة.",
        seoDescription: "قماش جورجيت 70x68 للزي الموحد والساري والدوباتا | Vaibhav Silks سورات.",
        specs: {
          composition: "١٠٠٪ بوليستر (يؤكد بالجدول)",
          gsm: "يؤكد حسب بطاقة الزي الموحد",
          width: "عرض ٤٤ / ٥٨ بوصة للزي الموحد",
          weave: "نسيج جورجيت بكثافة 70x68",
          finish: "تشطيب سهل العناية للزي الموحد",
          colours: "ألوان وطباعات مؤسسية مخصصة",
          packing: "رولات أو طرود ساري/دوباتا جاهزة",
          moq: "الحد الأدنى للمؤسسات عند العرض",
          delivery: "حسب الطلب",
        },
        applications: ["ساري الزي الموحد", "دوباتا الزي الموحد", "زي المؤسسات والشركات"],
      },
      es: {
        shortSummary: "Georgette 70x68 de alta resistencia para saris y dupattas de uniforme.",
        description: "El Georgette 70x68 ofrece repetibilidad de tono y resistencia al lavado diario en uniformes institucionales.",
        seoDescription: "Tejido Georgette 70x68 para uniformes | Vaibhav Silks Surat.",
        specs: {
          composition: "100% Poliéster (Confirmado)",
          gsm: "Confirmado por ficha uniforme",
          width: "Anchos 44 / 58 pulgadas",
          weave: "Construcción georgette 70x68",
          finish: "Acabado de fácil cuidado para uniformes",
          colours: "Pantone institucional y estampados",
          packing: "Rollos o saris/dupattas terminados",
          moq: "MOQ institucional en cotización",
          delivery: "Según pedido",
        },
        applications: ["Saris de uniforme", "Dupattas de uniforme", "Uniformes corporativos"],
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

const SEED_FINISHED_PRODUCTS = [
  {
    slug: "scarves",
    sortOrder: 1,
    linkFromUniformHub: false,
    translations: {
      en: {
        name: "Scarves",
        shortDesc: "Bulk woven scarves in chiffon, voile, crepe and satin for wholesalers and importers.",
        description: "Custom wholesale scarves manufactured from verified Vaibhav Silks chiffon, voile, satin and crepe qualities in bulk assortments.",
        dimensions: "Custom bulk dimensions per buyer specification (e.g. square & rectangular formats)",
        fabricChoices: "Chiffon, Cotton Feel Voile, Satin, Crepe, Nylon",
        finishing: "Baby-hem, pin-hem, overlock or fringe per bulk volume",
      },
      fr: {
        name: "Foulards / Écharpes",
        shortDesc: "Foulards tissés en gros en mousseline, voile, crêpe et satin.",
        description: "Foulards en gros confectionnés dans nos qualités mousseline, voile, satin et crêpe.",
        dimensions: "Dimensions sur mesure en gros selon cahier des charges acheteur",
        fabricChoices: "Mousseline, Voile Toucher Coton, Satin, Crêpe, Nylon",
        finishing: "Ourlet mouchoir, surjet ou franges selon volume",
      },
      ar: {
        name: "الأوشحة (Scarves)",
        shortDesc: "أوشحة منسوجة بالجملة من الشيفون والفوال والكريب والساتان.",
        description: "أوشحة بالجملة تُصنع من خامات الشيفون والفوال والساتان والكريب حسب مواصفات الطلب.",
        dimensions: "مقاسات مخصصة لطلبات الجملة حسب مواصفة المشتري",
        fabricChoices: "شيفون، فوال بملمس قطني، ساتان، كريب، نايلون",
        finishing: "ثني دقيق أو أوفرلوك حسب كمية الطلب",
      },
      es: {
        name: "Bufandas y Pañuelos",
        shortDesc: "Pañuelos y bufandas al por mayor en chiffon, voile, crepé y satén.",
        description: "Bufandas mayoristas confeccionadas en gasa, voile, satén y crepé según especificaciones.",
        dimensions: "Dimensiones personalizadas al por mayor según especificación",
        fabricChoices: "Chiffon, Voile Tacto Algodón, Satén, Crepé, Nylon",
        finishing: "Dobladillo fino, overlock o flecos según volumen",
      },
    },
  },
  {
    slug: "hijabs",
    sortOrder: 2,
    linkFromUniformHub: false,
    translations: {
      en: {
        name: "Hijabs",
        shortDesc: "Lightweight breathable hijabs in chiffon, georgette and Cotton Feel Voile.",
        description: "Bulk hijabs supplied to modest-wear brands and international distributors with coordinated colour palettes and custom finishing.",
        dimensions: "Standard & custom modest headwear sizes on bulk order",
        fabricChoices: "Hi-Multi Chiffon, Cotton Feel Voile, Georgette, Crepe",
        finishing: "Rolled hem, laser cut or neat stitched edges; polybag or carton packed",
      },
      fr: {
        name: "Hijabs",
        shortDesc: "Hijabs légers et respirants en mousseline, georgette et voile.",
        description: "Hijabs en gros destinés aux marques de mode pudique et distributeurs internationaux.",
        dimensions: "Tailles standard et sur mesure pour commandes en gros",
        fabricChoices: "Mousseline Hi-Multi, Voile Toucher Coton, Georgette, Crêpe",
        finishing: "Ourlet roulotté, coupe laser ou piqué ; emballage individuel ou carton",
      },
      ar: {
        name: "الحجاب (Hijabs)",
        shortDesc: "طرح حجاب خفيفة ومريحة من الشيفون والجورجيت والفوال.",
        description: "توريد الحجاب بالجملة لعلامات الأزياء المحتشمة والموزعين الدوليين بتشكيلات لونية متناسقة.",
        dimensions: "مقاسات قياسية ومخصصة لطلبات الجملة",
        fabricChoices: "شيفون هاي-ملتي، فوال بملمس قطني، جورجيت، كريب",
        finishing: "حواف مبرومة أو خياطة متقنة مع تغليف تصدير",
      },
      es: {
        name: "Hijabs",
        shortDesc: "Hijabs ligeros y transpirables en chiffon, georgette y voile.",
        description: "Hijabs al por mayor para distribuidores y marcas de moda modesta con paletas coordinadas.",
        dimensions: "Medidas estándar y personalizadas en pedidos al por mayor",
        fabricChoices: "Hi-Multi Chiffon, Voile Tacto Algodón, Georgette, Crepé",
        finishing: "Dobladillo enrollado o pespunte fino; empaque en caja",
      },
    },
  },
  {
    slug: "shaylas-sheilas",
    sortOrder: 3,
    linkFromUniformHub: false,
    translations: {
      en: {
        name: "Shaylas / Sheilas",
        shortDesc: "Gulf-market Shaylas crafted in soft voile, chiffon and sheer georgette.",
        description: "Custom finished Shaylas / Sheilas for Gulf wholesalers and importers in black, solid dyed or decorative qualities against bulk volumes.",
        dimensions: "Gulf rectangular headwear formats per buyer spec",
        fabricChoices: "Cotton Feel Voile, Chiffon, Georgette",
        finishing: "Precision hemming & bulk assortment packing",
      },
      fr: {
        name: "Shaylas / Sheilas",
        shortDesc: "Shaylas pour le marché du Golfe en voile doux, mousseline et georgette.",
        description: "Shaylas / Sheilas sur mesure en gros pour grossistes et importateurs du Golfe.",
        dimensions: "Formats rectangulaires Golfe selon spécification",
        fabricChoices: "Voile Toucher Coton, Mousseline, Georgette",
        finishing: "Ourlet précis & conditionnement par assortiment",
      },
      ar: {
        name: "الشيلات (Shaylas / Sheilas)",
        shortDesc: "شيلات مخصصة للأسواق الخليجية من الفوال الناعم والشيفون والجورجيت.",
        description: "شيلات مخصصة لتجار الجملة والمستوردين في الخليج بألوان الأسود العميق والألوان السادة.",
        dimensions: "مقاسات الشيلة الخليجية المستطيلة حسب مواصفة المشتري",
        fabricChoices: "فوال بملمس قطني، شيفون، جورجيت",
        finishing: "تشطيب حواف دقيق وتغليف كميات الجملة",
      },
      es: {
        name: "Shaylas / Sheilas",
        shortDesc: "Shaylas para el mercado del Golfo en voile suave, chiffon y georgette.",
        description: "Shaylas personalizadas al por mayor para importadores del Golfo.",
        dimensions: "Formatos rectangulares según especificación",
        fabricChoices: "Voile Tacto Algodón, Chiffon, Georgette",
        finishing: "Dobladillo de precisión y empaque por surtido",
      },
    },
  },
  {
    slug: "stoles",
    sortOrder: 4,
    linkFromUniformHub: false,
    translations: {
      en: {
        name: "Stoles",
        shortDesc: "Lightweight woven and jacquard stoles for seasonal and occasion-wear programs.",
        description: "Wholesale stoles offered in plain-dyed, digitally printed, self jacquard and metallic jacquard finishes.",
        dimensions: "Custom stole widths & lengths on bulk order",
        fabricChoices: "Chiffon, Viscose, Dobby, Metallic & Self Jacquard",
        finishing: "Eyelash, hemmed or fringed finish",
      },
      fr: {
        name: "Étoles",
        shortDesc: "Étoles tissées et jacquard pour collections saisonnières et de cérémonie.",
        description: "Étoles en gros teintes unies, imprimées numériquement ou en jacquard.",
        dimensions: "Largeurs et longueurs sur mesure en gros",
        fabricChoices: "Mousseline, Viscose, Dobby, Jacquard Métallique & Ton sur Ton",
        finishing: "Finition ourlée, cils ou franges",
      },
      ar: {
        name: "الشالات الطويلة (Stoles)",
        shortDesc: "شالات منسوجة وجاكار خفيفة للمواسم والمناسبات.",
        description: "شالات بالجملة متوفرة سادة أو مطبوعة رقمياً أو جاكار سادة ومعدني.",
        dimensions: "أطوال وعروض مخصصة لطلبات الجملة",
        fabricChoices: "شيفون، فيسكوز، دوبي، جاكار معدني وسيلف جاكار",
        finishing: "أطراف مهدبة أو مخيطة حسب الطلب",
      },
      es: {
        name: "Estolas",
        shortDesc: "Estolas tejidas y jacquard para colecciones de temporada y ceremonia.",
        description: "Estolas al por mayor lisas, estampadas digitalmente o en jacquard.",
        dimensions: "Anchos y largos a medida en pedidos mayoristas",
        fabricChoices: "Chiffon, Viscosa, Dobby, Jacquard Metálico y Liso",
        finishing: "Acabado con dobladillo o flecos",
      },
    },
  },
  {
    slug: "dupattas",
    sortOrder: 5,
    linkFromUniformHub: false,
    translations: {
      en: {
        name: "Dupattas",
        shortDesc: "Nylon, Chanderi, chiffon and georgette dupattas for wholesalers and apparel brands.",
        description: "Bulk dupattas produced across sheer, dobby, Chanderi and printed woven qualities for domestic and export ethnic wear markets.",
        dimensions: "Standard 2.25m–2.5m lengths or custom bulk sizes",
        fabricChoices: "Nylon Dupatta Fabric, Chanderi Chiffon, Tissue Chiffon, Georgette",
        finishing: "Pico, hemming or decorative edging per order spec",
      },
      fr: {
        name: "Dupattas",
        shortDesc: "Dupattas en nylon, Chanderi, mousseline et georgette pour grossistes.",
        description: "Dupattas en gros en qualités transparentes, dobby, Chanderi et imprimées.",
        dimensions: "Longueurs 2,25m–2,5m ou sur mesure en gros",
        fabricChoices: "Nylon Dupatta, Chanderi Mousseline, Tissue, Georgette",
        finishing: "Picot, ourlet ou bordure décorative selon commande",
      },
      ar: {
        name: "الدوباتا (Dupattas)",
        shortDesc: "دوباتا من النايلون والتشانديري والشيفون والجورجيت لتجار الجملة.",
        description: "دوباتا بالجملة من خامات الشيفون والدوبي والتشانديري والنايلون للأسواق المحلية والتصدير.",
        dimensions: "أطوال قياسية أو مقاسات مخصصة لطلبات الجملة",
        fabricChoices: "نايلون دوباتا، تشانديري شيفون، تيشو شيفون، جورجيت",
        finishing: "تشطيب بيكو أو ثني حواف حسب مواصفة الطلب",
      },
      es: {
        name: "Dupattas",
        shortDesc: "Dupattas en nylon, Chanderi, chiffon y georgette al por mayor.",
        description: "Dupattas mayoristas en calidades transparentes, dobby, Chanderi y estampadas.",
        dimensions: "Largos estándar o medidas personalizadas al por mayor",
        fabricChoices: "Nylon Dupatta, Chanderi Chiffon, Tissue, Georgette",
        finishing: "Pico, dobladillo o acabado decorativo",
      },
    },
  },
  {
    slug: "uniform-sarees",
    sortOrder: 6,
    linkFromUniformHub: true,
    translations: {
      en: {
        name: "Uniform Sarees",
        shortDesc: "Institutional uniform sarees in Russian Georgette, 70x68 Georgette and Poly Crepe.",
        description: "Bulk uniform sarees engineered for schools, corporate teams, hospitality and institutions with consistent shade repeatability.",
        dimensions: "Standard saree length (with/without blouse piece per bulk spec)",
        fabricChoices: "Russian Georgette, 70x68 Georgette, Poly Crepe Uniform Quality",
        finishing: "Cut, inspected and uniform-set packed at our Surat facility",
      },
      fr: {
        name: "Saris d'Uniformes",
        shortDesc: "Saris d'uniformes institutionnels en Georgette Russe, 70x68 et Poly Crêpe.",
        description: "Saris d'uniformes en gros pour écoles, entreprises et hôtellerie avec répétabilité des coloris.",
        dimensions: "Longueur sari standard (avec/sans pièce corsage selon commande)",
        fabricChoices: "Georgette Russe, Georgette 70x68, Poly Crêpe Uniforme",
        finishing: "Coupé, inspecté et conditionné en lots à Surat",
      },
      ar: {
        name: "ساري الزي الموحد",
        shortDesc: "ساري الزي الموحد للمؤسسات من الجورجيت الروسي و70x68 وبولي كريب.",
        description: "ساري الزي الموحد للمدارس والشركات والفنادق بثبات عالٍ في الألوان وجودة متكررة.",
        dimensions: "طول الساري القياسي مع أو بدون قطعة بلوزة حسب الطلب",
        fabricChoices: "جورجيت روسي، جورجيت 70x68، بولي كريب للزي الموحد",
        finishing: "مقصوص ومفحوص ومعبأ كمجموعات موحدة في منشأتنا بسورات",
      },
      es: {
        name: "Saris de Uniforme",
        shortDesc: "Saris de uniforme institucional en Georgette Ruso, 70x68 y Poly Crepé.",
        description: "Saris de uniforme al por mayor para escuelas, empresas y hostelería con tonos repetibles.",
        dimensions: "Largo estándar de sari según especificación institucional",
        fabricChoices: "Georgette Ruso, Georgette 70x68, Poly Crepé Uniforme",
        finishing: "Cortado, inspeccionado y embalado en lotes en Surat",
      },
    },
  },
  {
    slug: "uniform-dupattas",
    sortOrder: 7,
    linkFromUniformHub: true,
    translations: {
      en: {
        name: "Uniform Dupattas",
        shortDesc: "Bulk uniform dupattas matched to institutional shade cards and uniform fabric lines.",
        description: "Supplied to uniform wholesalers, schools and institutional distributors in coordinated dyed and printed uniform finishes.",
        dimensions: "Institutional uniform dupatta dimensions per bulk tender/order",
        fabricChoices: "70x68 Georgette, Russian Georgette, Poly Crepe, Nylon",
        finishing: "Hemmed / pico edges & institutional bundle packing",
      },
      fr: {
        name: "Dupattas d'Uniformes",
        shortDesc: "Dupattas d'uniformes en gros assortis aux nuanciers institutionnels.",
        description: "Fournis aux grossistes d'uniformes, écoles et distributeurs institutionnels.",
        dimensions: "Dimensions conformes aux cahiers des charges institutionnels",
        fabricChoices: "Georgette 70x68, Georgette Russe, Poly Crêpe, Nylon",
        finishing: "Ourlet / picot & emballage par lots institutionnels",
      },
      ar: {
        name: "دوباتا الزي الموحد",
        shortDesc: "دوباتا الزي الموحد بالجملة مطابقة لألوان المؤسسات والمدارس.",
        description: "توريد لموزعي الزي الموحد والمدارس والمؤسسات بألوان مصبوغة أو مطبوعة متطابقة.",
        dimensions: "مقاسات دوباتا الزي الموحد حسب مواصفة المناقصة أو الطلب",
        fabricChoices: "جورجيت 70x68، جورجيت روسي، بولي كريب، نايلون",
        finishing: "تشطيب حواف متقن وتعبئة مخصصة للمؤسسات",
      },
      es: {
        name: "Dupattas de Uniforme",
        shortDesc: "Dupattas de uniforme al por mayor igualadas a cartas institucionales.",
        description: "Suministradas a mayoristas de uniformes, colegios y distribuidores institucionales.",
        dimensions: "Medidas institucionales según pedido mayorista",
        fabricChoices: "Georgette 70x68, Georgette Ruso, Poly Crepé, Nylon",
        finishing: "Dobladillo / pico y empaque por lotes institucionales",
      },
    },
  },
];

const SEED_APPLICATIONS = [
  {
    slug: "north-african-traditional-wear-fabrics",
    sortOrder: 1,
    isRegional: true,
    recommendedCategories: ["satin", "crepe", "chiffon", "metallic-jacquard", "self-jacquard", "georgette"],
    translations: {
      en: {
        title: "North Africa (Morocco, Algeria & Egypt)",
        h1: "Fabrics for Moroccan, Algerian & Egyptian Traditional Clothing",
        seoTitle: "North African Traditional Wear Fabrics | Vaibhav Silks",
        seoDescription: "Explore fabrics for Moroccan Caftans, Algerian Gandouras and Egyptian Galabeyas: chiffon, crepe, satin and jacquard.",
        countriesOrFocus: "Morocco • Algeria • Egypt (Tunisia & Libya where qualities confirmed)",
        summary: "Chiffon, Crepe, Satin, Georgette, Voile, Metallic & Self Jacquard for Caftan, Takchita, Gandoura, Jabador, Karakou and Galabeya.",
        body: "Vaibhav Silks offers woven fabrics for importers, wholesalers and garment manufacturers targeting North Africa, including Morocco, Algeria, Egypt, Tunisia and Libya. Our range includes Chiffon, Crepe, Satin, Georgette, Voile, Metallic Jacquard and Self Jacquard for selected traditional clothing, embroidery and occasion-wear applications.",
        ctaNote: "Other markets: Tunisian Jebba and Libyan traditional clothing mentioned only where relevant qualities are confirmed. Send bulk enquiry with quality, GSM, width, quantity and destination port.",
      },
      fr: {
        title: "Afrique du Nord (Maroc, Algérie & Égypte)",
        h1: "Tissus pour Caftan Marocain, Gandoura Algérienne & Galabeya Égyptienne",
        seoTitle: "Tissus pour Caftan, Gandoura & Galabeya (Afrique du Nord) | Vaibhav Silks",
        seoDescription: "Découvrez nos tissus pour caftan marocain, gandoura algérienne et galabeya égyptienne : tissu mousseline, tissu satin, tissu crêpe et jacquard.",
        countriesOrFocus: "Maroc • Algérie • Égypte",
        summary: "Tissu pour caftan, tissu pour gandoura, takchita, jabador, karakou et galabeya en mousseline, crêpe, satin et jacquard.",
        body: "Vaibhav Silks propose des tissus en gros aux importateurs, grossistes et confectionneurs ciblant l'Afrique du Nord (Maroc, Algérie, Égypte, Tunisie et Libye).",
      },
      ar: {
        title: "شمال أفريقيا (المغرب، الجزائر ومصر)",
        h1: "أقمشة الملابس التقليدية المغربية والجزائرية والمصرية",
        seoTitle: "أقمشة الأزياء التقليدية لشمال أفريقيا | Vaibhav Silks",
        seoDescription: "استكشف أقمشة القفطان المغربي والقندورة الجزائرية والجلابية المصرية: شيفون، كريب، ساتان وجاكار.",
        countriesOrFocus: "المغرب • الجزائر • مصر",
        summary: "شيفون وكريب وساتان وجورجيت وفوال وجاكار للقفطان والتكشيطة والقندورة والجبادور والكراكو والجلابية.",
        body: "تقدم Vaibhav Silks أقمشة منسوجة للمستوردين وتجار الجملة ومصانع الملابس الموجهة لأسواق شمال أفريقيا.",
      },
      es: {
        title: "África del Norte (Marruecos, Argelia y Egipto)",
        h1: "Tejidos para Vestimenta Tradicional de Marruecos, Argelia y Egipto",
        seoTitle: "Tejidos para Ropa Tradicional del Norte de África | Vaibhav Silks",
        seoDescription: "Explore tejidos para caftán marroquí, gandoura argelina y galabeya egipcia: chiffon, crepé, satén y jacquard.",
        countriesOrFocus: "Marruecos • Argelia • Egipto",
        summary: "Chiffon, crepé, satén, georgette, voile y jacquard para caftán, takchita, gandoura, karakou y galabeya.",
        body: "Vaibhav Silks ofrece tejidos planos a importadores y mayoristas orientados a África del Norte.",
      },
    },
    subSections: [
      {
        heading: { en: "Morocco", fr: "Maroc", ar: "المغرب", es: "Marruecos" },
        body: {
          en: "Selected Satin, French Crepe, Chiffon and Jacquard qualities may be considered for Caftans (Kaftans), Takchita, Gandoura, Jabador and selected Djellaba designs. For local trade names such as Sousdi or Soussdi, confirm the buyer's reference sample before recommending a fabric.",
          fr: "Certaines qualités de satin, crêpe français, mousseline et jacquard conviennent au caftan, takchita, gandoura, jabador et djellaba.",
          ar: "تناسب أصناف الساتان والكريب الفرنسي والشيفون والجاكار القفطان والتكشيطة والقندورة والجبادور والجلابة.",
          es: "Calidades de satén, crepé francés, chiffon y jacquard para caftán, takchita, gandoura, jabador y djellaba.",
        },
      },
      {
        heading: { en: "Algeria", fr: "Algérie", ar: "الجزائر", es: "Argelia" },
        body: {
          en: "Selected Satin, Crepe and decorative Jacquard qualities may suit Gandoura, Caftan and decorative elements of Karakou-style occasion wear, depending on construction and finish.",
          fr: "Le satin, le crêpe et les jacquards décoratifs conviennent aux gandouras, caftans et détails du karakou algérien.",
          ar: "تناسب أصناف الساتان والكريب والجاكار المزخرف القندورة والقفطان والتفاصيل الزخرفية لأزياء الكراكو.",
          es: "Satén, crepé y jacquard decorativo adecuados para gandoura, caftán y detalles de karakou.",
        },
      },
      {
        heading: { en: "Egypt", fr: "Égypte", ar: "مصر", es: "Egipto" },
        body: {
          en: "Selected woven fabrics may suit Egyptian Galabeya (Galabiya / Gallabeya), Kaftan-style garments, robes and dresses, depending on weight, opacity and drape.",
          fr: "Différents tissus tissés conviennent à la galabeya égyptienne, aux caftans, peignoirs et robes.",
          ar: "تناسب أقمشة مختارة الجلابية المصرية والقفاطين والأرواب والفساتين حسب الوزن والشفافية.",
          es: "Tejidos seleccionados para galabeya egipcia, caftanes, batas y vestidos.",
        },
      },
    ],
  },
  {
    slug: "gulf-traditional-wear-fabrics",
    sortOrder: 2,
    isRegional: true,
    recommendedCategories: ["chiffon", "voile", "crepe", "satin", "georgette", "self-jacquard", "metallic-jacquard"],
    translations: {
      en: {
        title: "Gulf Region (UAE, Saudi Arabia, Oman, Qatar, Kuwait & Bahrain)",
        h1: "Fabrics for Gulf Traditional Wear & Modest Fashion",
        seoTitle: "Gulf Traditional Wear & Modest Fashion Fabrics | Vaibhav Silks",
        seoDescription: "Chiffon, voile, crepe, satin and jacquard for selected Gulf headwear and modest fashion applications.",
        countriesOrFocus: "UAE • Saudi Arabia • Oman • Qatar • Kuwait • Bahrain",
        summary: "Shayla, Sheila & Hijab headwear in Chiffon and Voile; Jalabiya and Abaya qualities in Crepe, Satin, Georgette and Jacquard.",
        body: "Vaibhav Silks welcomes fabric enquiries from buyers in UAE, Saudi Arabia, Oman, Qatar, Kuwait and Bahrain. Selected Chiffon and Cotton Feel Voile may suit Shayla, Sheila and Hijab headwear. Crepe, Satin, Georgette and decorative Jacquard may suit Jalabiya (Jellabiya), selected Abaya designs and modest fashion.",
      },
      fr: {
        title: "Région du Golfe (EAU, Arabie Saoudite, Oman, Qatar, Koweït, Bahreïn)",
        h1: "Tissus pour Tenues du Golfe & Mode Pudique",
        seoTitle: "Tissus Mode Pudique & Tenues du Golfe | Vaibhav Silks",
        seoDescription: "Mousseline, voile, crêpe, satin et jacquard pour foulards Shayla/Hijab, Abaya et Jalabiya du Golfe.",
        countriesOrFocus: "EAU • Arabie Saoudite • Oman • Qatar • Koweït • Bahreïn",
        summary: "Shayla, Sheila & Hijab en mousseline et voile ; Jalabiya et Abaya en crêpe, satin, georgette et jacquard.",
        body: "Vaibhav Silks répond aux acheteurs des Émirats, d'Arabie Saoudite, d'Oman, du Qatar, du Koweït et de Bahreïn.",
      },
      ar: {
        title: "منطقة الخليج (الإمارات، السعودية، عُمان، قطر، الكويت، البحرين)",
        h1: "أقمشة الأزياء الخليجية التقليدية والأزياء المحتشمة",
        seoTitle: "أقمشة الأزياء الخليجية والمحتشمة | Vaibhav Silks",
        seoDescription: "شيفون وفوال وكريب وساتان وجاكار لأغطية الرأس والأزياء المحتشمة في الخليج.",
        countriesOrFocus: "الإمارات • السعودية • عُمان • قطر • الكويت • البحرين",
        summary: "شيلات وحجاب من الشيفون والفوال؛ جلابيات وعبايات من الكريب والساتان والجورجيت والجاكار.",
        body: "ترحب Vaibhav Silks باستفسارات المشترين في الإمارات والسعودية وعُمان وقطر والكويت والبحرين.",
      },
      es: {
        title: "Región del Golfo (EAU, Arabia Saudita, Omán, Catar, Kuwait, Baréin)",
        h1: "Tejidos para Vestimenta del Golfo y Moda Modesta",
        seoTitle: "Tejidos para Moda Modesta y del Golfo | Vaibhav Silks",
        seoDescription: "Chiffon, voile, crepé, satén y jacquard para Shayla, Hijab, Abaya y Jalabiya del Golfo.",
        countriesOrFocus: "EAU • Arabia Saudita • Omán • Catar • Kuwait • Baréin",
        summary: "Shayla, Sheila e Hijab en chiffon y voile; Jalabiya y Abaya en crepé, satén, georgette y jacquard.",
        body: "Atendemos compradores de EAU, Arabia Saudita, Omán, Catar, Kuwait y Baréin.",
      },
    },
  },
  {
    slug: "west-african-clothing-fabrics",
    sortOrder: 3,
    isRegional: true,
    recommendedCategories: ["crepe", "satin", "chiffon", "georgette", "metallic-jacquard", "self-jacquard"],
    translations: {
      en: {
        title: "West Africa (Senegal, Mali, Guinea, Nigeria & Ghana)",
        h1: "Fabrics for West African Traditional Clothing",
        seoTitle: "West African Clothing Fabrics | Vaibhav Silks",
        seoDescription: "Explore crepe, satin, chiffon and decorative jacquard for selected West African clothing and occasion wear.",
        countriesOrFocus: "Senegal • Mali • Guinea • Nigeria • Ghana",
        summary: "Crepe, Satin, Chiffon, Georgette and Jacquard qualities suited for women's Boubou (Bubu), flowing dresses and occasion wear.",
        body: "For buyers in Senegal, Mali, Guinea, Nigeria and Ghana, selected Crepe, Satin, Chiffon, Georgette and Jacquard qualities may suit women's Boubou (Bubu), flowing dresses, embroidery and occasion wear.",
      },
      fr: {
        title: "Afrique de l'Ouest (Sénégal, Mali, Guinée, Nigéria & Ghana)",
        h1: "Tissus pour Tenues Traditionnelles d'Afrique de l'Ouest",
        seoTitle: "Tissus pour Boubou & Tenues d'Afrique de l'Ouest | Vaibhav Silks",
        seoDescription: "Crêpe, satin, mousseline et jacquard décoratif pour boubous féminins, broderies et tenues de fête.",
        countriesOrFocus: "Sénégal • Mali • Guinée • Nigéria • Ghana",
        summary: "Crêpe, satin, mousseline, georgette et jacquard adaptés au Boubou (Bubu) féminin.",
        body: "Pour le Sénégal, le Mali, la Guinée, le Nigéria et le Ghana, nos tissus conviennent aux boubous féminins et robes.",
      },
      ar: {
        title: "غرب أفريقيا (السنغال، مالي، غينيا، نيجيريا وغانا)",
        h1: "أقمشة الملابس التقليدية في غرب أفريقيا",
        seoTitle: "أقمشة ملابس غرب أفريقيا | Vaibhav Silks",
        seoDescription: "استكشف الكريب والساتان والشيفون والجاكار المزخرف لملابس البوبو النسائية في غرب أفريقيا.",
        countriesOrFocus: "السنغال • مالي • غينيا • نيجيريا • غانا",
        summary: "كريب وساتان وشيفون وجورجيت وجاكار مناسبة لملابس البوبو النسائية والفساتين.",
        body: "للمشترين في السنغال ومالي وغينيا ونيجيريا وغانا، تناسب خاماتنا البوبو النسائي والفساتين.",
      },
      es: {
        title: "África Occidental (Senegal, Malí, Guinea, Nigeria y Ghana)",
        h1: "Tejidos para Vestimenta Tradicional de África Occidental",
        seoTitle: "Tejidos para Ropa de África Occidental | Vaibhav Silks",
        seoDescription: "Explore crepé, satén, chiffon y jacquard decorativo para Boubou femenino en África Occidental.",
        countriesOrFocus: "Senegal • Malí • Guinea • Nigeria • Ghana",
        summary: "Crepé, satén, chiffon, georgette y jacquard adecuados para Boubou femenino.",
        body: "Para compradores de Senegal, Malí, Guinea, Nigeria y Ghana, nuestras calidades son ideales para Boubou femenino.",
      },
    },
  },
  {
    slug: "east-african-clothing-fabrics",
    sortOrder: 4,
    isRegional: true,
    recommendedCategories: ["chiffon", "voile", "metallic-jacquard"],
    translations: {
      en: {
        title: "East Africa (Somalia, Djibouti, Ethiopia & Kenya)",
        h1: "Fabrics for East African Traditional Clothing",
        seoTitle: "East African Clothing Fabrics | Vaibhav Silks",
        seoDescription: "Lightweight woven fabric options for Somali Dirac, Garbasaar and other selected clothing applications.",
        countriesOrFocus: "Somalia • Djibouti • Ethiopia • Kenya",
        summary: "Chiffon, Voile and decorative lightweight woven fabrics for Somali Dirac (Diraac) and Garbasaar head coverings.",
        body: "For buyers in Somalia, Djibouti, Ethiopia and Kenya, selected Chiffon, Voile and decorative woven fabrics may be considered for Somali Dirac (Diraac), Garbasaar head coverings and lightweight clothing.",
      },
      fr: {
        title: "Afrique de l'Est (Somalie, Djibouti, Éthiopie & Kenya)",
        h1: "Tissus pour Tenues Traditionnelles d'Afrique de l'Est",
        seoTitle: "Tissus Dirac & Garbasaar (Afrique de l'Est) | Vaibhav Silks",
        seoDescription: "Tissus légers pour Dirac somalien, Garbasaar et tenues légères d'Afrique de l'Est.",
        countriesOrFocus: "Somalie • Djibouti • Éthiopie • Kenya",
        summary: "Mousseline, voile et tissus légers pour Dirac (Diraac) et voiles Garbasaar.",
        body: "Pour la Somalie, Djibouti, l'Éthiopie et le Kenya, certaines mousselines et voiles conviennent au Dirac et Garbasaar.",
      },
      ar: {
        title: "شرق أفريقيا (الصومال، جيبوتي، إثيوبيا وكينيا)",
        h1: "أقمشة الملابس التقليدية في شرق أفريقيا",
        seoTitle: "أقمشة ملابس شرق أفريقيا | Vaibhav Silks",
        seoDescription: "خيارات أقمشة منسوجة خفيفة الوزن للديراع الصومالي والغربسار.",
        countriesOrFocus: "الصومال • جيبوتي • إثيوبيا • كينيا",
        summary: "شيفون وفوال وأقمشة خفيفة مزخرفة للديراع الصومالي وأغطية الرأس الغربسار.",
        body: "للمشترين في الصومال وجيبوتي وإثيوبيا وكينيا، تناسب أصناف الشيفون والفوال الديراع الصومالي والغربسار.",
      },
      es: {
        title: "África Oriental (Somalia, Yibuti, Etiopía y Kenia)",
        h1: "Tejidos para Vestimenta Tradicional de África Oriental",
        seoTitle: "Tejidos para Ropa de África Oriental | Vaibhav Silks",
        seoDescription: "Tejidos planos ligeros para Dirac somalí, Garbasaar y prendas ligeras.",
        countriesOrFocus: "Somalia • Yibuti • Etiopía • Kenia",
        summary: "Chiffon, voile y tejidos ligeros para Dirac somalí y pañuelos Garbasaar.",
        body: "Para compradores de Somalia, Yibuti, Etiopía y Kenia, calidades seleccionadas de chiffon y voile.",
      },
    },
  },
  {
    slug: "african-wraps-headwear",
    sortOrder: 5,
    isRegional: true,
    recommendedCategories: ["voile", "chiffon"],
    translations: {
      en: {
        title: "African Wraps & Headwear",
        h1: "Fabrics for African Wraps & Headwear",
        seoTitle: "African Wrap & Headwear Fabrics | Vaibhav Silks",
        seoDescription: "Lightweight woven fabrics for selected African wraps, scarves and headwear.",
        countriesOrFocus: "Mauritanian Melhfa (Malahfa) • Sudanese Toub (Toob) • Scarves & Wraps",
        summary: "Lightweight voile and chiffon fabrics subject to required wrap dimensions, drape and finish.",
        body: "Selected lightweight fabrics may be considered for Mauritanian Melhfa (Malahfa), Sudanese Toub (Toob), scarves and wraps, subject to required dimensions, drape and finish.",
      },
      fr: {
        title: "Étoffes Enveloppantes & Foulards Africains",
        h1: "Tissus pour Melhfa, Toub, Foulards & Étoles",
        seoTitle: "Tissus pour Melhfa & Toub (Foulards Africains) | Vaibhav Silks",
        seoDescription: "Tissus légers pour Melhfa mauritanienne, Toub soudanais, foulards et étoles.",
        countriesOrFocus: "Melhfa mauritanienne • Toub soudanais • Foulards",
        summary: "Voiles et mousselines légères adaptés aux dimensions, au drapé et aux finitions requises.",
        body: "Certains tissus légers conviennent à la Melhfa mauritanienne et au Toub soudanais.",
      },
      ar: {
        title: "الأغطية والأوشحة الأفريقية",
        h1: "أقمشة الملحفة والثوب السوداني وأغطية الرأس",
        seoTitle: "أقمشة الأغطية وأوشحة الرأس الأفريقية | Vaibhav Silks",
        seoDescription: "أقمشة منسوجة خفيفة للملحفة الموريتانية والثوب السوداني والأوشحة.",
        countriesOrFocus: "الملحفة الموريتانية • الثوب السوداني • الأوشحة",
        summary: "أقمشة فوال وشيفون خفيفة الوزن وفق المقاسات المطلوبة والانسيابية.",
        body: "قد تناسب الأقمشة الخفيفة المختارة الملحفة الموريتانية والثوب السوداني والأوشحة.",
      },
      es: {
        title: "Envolturas y Pañuelos Africanos",
        h1: "Tejidos para Melhfa, Toub y Pañuelos Africanos",
        seoTitle: "Tejidos para Envolturas y Pañuelos Africanos | Vaibhav Silks",
        seoDescription: "Tejidos ligeros para Melhfa mauritana, Toub sudanés y pañuelos.",
        countriesOrFocus: "Melhfa mauritana • Toub sudanés • Pañuelos",
        summary: "Voile y chiffon ligeros sujetos a dimensiones, caída y acabado requeridos.",
        body: "Tejidos ligeros seleccionados para Melhfa mauritana, Toub sudanés y pañuelos.",
      },
    },
  },
  {
    slug: "embroidery-embellishment",
    sortOrder: 6,
    isRegional: false,
    recommendedCategories: ["chiffon", "crepe", "georgette", "dobby-chanderi"],
    translations: {
      en: {
        title: "Embroidery & Embellishment",
        h1: "Fabrics for Embroidery & Embellishment",
        seoTitle: "Fabrics for Embroidery & Embellishment | Vaibhav Silks",
        seoDescription: "Chiffon, Crepe, Georgette and Jacquard base fabrics suited for machine and hand embroidery.",
        summary: "Chiffon, Crepe, suitable Jacquards and verified embroidery base qualities.",
        body: "Vaibhav Silks supplies stable chiffon, crepe, georgette and dobby weave grounds engineered to hold multi-head machine embroidery, sequence work and bead embellishments.",
      },
      fr: {
        title: "Broderie & Embellissement",
        h1: "Tissus pour Broderie & Embellissement",
        seoTitle: "Tissus Supports de Broderie en Gros | Vaibhav Silks",
        seoDescription: "Mousseline, crêpe, georgette et jacquard adaptés à la broderie.",
        summary: "Mousseline, crêpe, jacquards et supports de broderie vérifiés.",
        body: "Vaibhav Silks fournit des bases stables adaptées à la broderie industrielle et artisanale.",
      },
      ar: {
        title: "التطريز والزخرفة",
        h1: "أقمشة للتطريز والزخرفة",
        seoTitle: "أقمشة التطريز بالجملة | Vaibhav Silks",
        seoDescription: "أقمشة شيفون وكريب وجورجيت وجاكار مناسبة للتطريز الآلي واليدوي.",
        summary: "الشيفون والكريب والجاكار وقواعد التطريز المعتمدة.",
        body: "توفر Vaibhav Silks قواعد متوازنة من الشيفون والكريب والجورجيت تتحمل التطريز الآلي واليدوي.",
      },
      es: {
        title: "Bordado y Adorno",
        h1: "Tejidos para Bordado y Adorno",
        seoTitle: "Tejidos para Bordado al por Mayor | Vaibhav Silks",
        seoDescription: "Chiffon, crepé, georgette y jacquard aptos para bordado.",
        summary: "Chiffon, crepé, jacquards y bases de bordado verificadas.",
        body: "Suministramos bases estables para bordado industrial y artesanal.",
      },
    },
  },
  {
    slug: "digital-printing",
    sortOrder: 7,
    isRegional: false,
    recommendedCategories: ["viscose-rayon", "satin", "crepe", "chiffon"],
    translations: {
      en: {
        title: "Digital Printing",
        h1: "Fabrics for Digital Printing",
        seoTitle: "Fabrics for Digital Printing | Vaibhav Silks",
        seoDescription: "Viscose Natural Crepe and printable polyester/viscose qualities matched to compatible digital printing methods.",
        summary: "Viscose Natural Crepe and verified printable qualities with printing method compatibility confirmed per order.",
        body: "Depending on whether buyers utilize reactive ink (viscose/cellulosic) or disperse/sublimation ink (polyester), we supply verified RFD/PFD and greige-prepared qualities with uniform width and curl-free roll edges.",
      },
      fr: {
        title: "Impression Numérique",
        h1: "Tissus pour Impression Numérique",
        seoTitle: "Tissus RFD / PFD pour Impression Numérique | Vaibhav Silks",
        seoDescription: "Crêpe Naturel Viscose et supports polyester/viscose compatibles impression numérique.",
        summary: "Crêpe Naturel Viscose et qualités imprimables avec compatibilité vérifiée.",
        body: "Nous fournissons des qualités RFD/PFD calibrées pour l'impression réactive et par sublimation.",
      },
      ar: {
        title: "الطباعة الرقمية",
        h1: "أقمشة للطباعة الرقمية",
        seoTitle: "أقمشة للطباعة الرقمية | Vaibhav Silks",
        seoDescription: "كريب فيسكوز طبيعي وخامات قابلة للطباعة الرقمية حسب نوع الماكينة.",
        summary: "كريب الفيسكوز الطبيعي والخامات المخصصة للطباعة الرقمية مع تأكيد التوافق.",
        body: "نوفر خامات مجهزة للطباعة بالأحبار التفاعلية أو طباعة السبليميشن بجودة سطح متجانسة.",
      },
      es: {
        title: "Estampación Digital",
        h1: "Tejidos para Estampación Digital",
        seoTitle: "Tejidos para Estampación Digital | Vaibhav Silks",
        seoDescription: "Viscose Natural Crepe y soportes para estampación digital.",
        summary: "Viscose Natural Crepe y calidades imprimibles con compatibilidad confirmada.",
        body: "Suministramos bases RFD/PFD preparadas para tinta reactiva y sublimación.",
      },
    },
  },
  {
    slug: "modest-fashion",
    sortOrder: 8,
    isRegional: false,
    recommendedCategories: ["crepe", "voile", "chiffon", "georgette"],
    translations: {
      en: {
        title: "Modest Fashion",
        h1: "Fabrics for Modest Fashion",
        seoTitle: "Fabrics for Modest Fashion | Vaibhav Silks",
        seoDescription: "Voile, Chiffon, Crepe and Georgette fabrics engineered for Abayas, Hijabs, Shaylas and modest outerwear.",
        summary: "Voile, Chiffon, Crepe and Georgette balancing airflow, opacity and graceful movement.",
        body: "Designed for international modest-fashion manufacturers requiring high-drape opaque crepes for Abayas and Jilbabs alongside lightweight breathable chiffons and voiles for matching headwear.",
      },
      fr: {
        title: "Mode Pudique",
        h1: "Tissus pour Mode Pudique",
        seoTitle: "Tissus pour Abayas, Hijabs & Mode Pudique | Vaibhav Silks",
        seoDescription: "Voile, mousseline, crêpe et georgette pour abayas, hijabs, shaylas et tuniques.",
        summary: "Voile, mousseline, crêpe et georgette alliant respirabilité, opacité et fluidité.",
        body: "Conçus pour les fabricants de mode pudique recherchant crêpes opaques et mousselines respirantes.",
      },
      ar: {
        title: "الأزياء المحتشمة",
        h1: "أقمشة للأزياء المحتشمة",
        seoTitle: "أقمشة الأزياء المحتشمة | Vaibhav Silks",
        seoDescription: "فوال وشيفون وكريب وجورجيت للعبايات والحجاب والشيلات والأزياء المحتشمة.",
        summary: "فوال وشيفون وكريب وجورجيت بتوازن مثالي بين التهوية والستر والانسيابية.",
        body: "مصممة لمصنعي الأزياء المحتشمة الباحثين عن أقمشة كريب غير شفافة للعبايات مع شيفون وفوال متناسق.",
      },
      es: {
        title: "Moda Modesta",
        h1: "Tejidos para Moda Modesta",
        seoTitle: "Tejidos para Moda Modesta | Vaibhav Silks",
        seoDescription: "Voile, chiffon, crepé y georgette para abayas, hijabs, shaylas y prendas modestas.",
        summary: "Voile, chiffon, crepé y georgette equilibrando frescura, opacidad y caída.",
        body: "Pensados para fabricantes de moda modesta que requieren crepés opacos junto a chiffon y voile.",
      },
    },
  },
  {
    slug: "scarves-headwear",
    sortOrder: 9,
    isRegional: false,
    recommendedCategories: ["voile", "chiffon", "nylon"],
    translations: {
      en: {
        title: "Scarves & Headwear",
        h1: "Fabrics for Scarves & Headwear",
        seoTitle: "Fabrics for Scarves & Headwear | Vaibhav Silks",
        seoDescription: "Voile, Chiffon and Nylon woven fabrics for wholesale scarves, hijabs, Shaylas and wraps.",
        summary: "Voile, Chiffon and Nylon qualities for light breathable headwear.",
        body: "Available in roll form for converters or as finished scarves, hijabs and Shaylas in suitable bulk quantities.",
      },
      fr: {
        title: "Foulards & Couvre-chefs",
        h1: "Tissus pour Foulards & Hijabs",
        seoTitle: "Tissus pour Foulards & Hijabs | Vaibhav Silks",
        seoDescription: "Voile, mousseline et nylon pour foulards et hijabs en gros.",
        summary: "Voile, mousseline et nylon respirants.",
        body: "Disponibles en rouleaux pour confectionneurs ou en produits finis en gros.",
      },
      ar: {
        title: "الأوشحة وأغطية الرأس",
        h1: "أقمشة للأوشحة وأغطية الرأس",
        seoTitle: "أقمشة الأوشحة وأغطية الرأس | Vaibhav Silks",
        seoDescription: "فوال وشيفون ونايلون للأوشحة والحجاب والشيلات بالجملة.",
        summary: "فوال وشيفون ونايلون خفيف لأغطية الرأس.",
        body: "متوفرة كرولات قماش أو منتجات جاهزة بكميات الجملة.",
      },
      es: {
        title: "Pañuelos y Cabecera",
        h1: "Tejidos para Pañuelos y Cabecera",
        seoTitle: "Tejidos para Pañuelos | Vaibhav Silks",
        seoDescription: "Voile, chiffon y nylon para pañuelos e hijabs al por mayor.",
        summary: "Voile, chiffon y nylon transpirables.",
        body: "Disponibles en rollo o como pañuelos y hijabs terminados al por mayor.",
      },
    },
  },
  {
    slug: "traditional-clothing",
    sortOrder: 10,
    isRegional: false,
    recommendedCategories: ["satin", "crepe", "metallic-jacquard", "self-jacquard", "dobby-chanderi"],
    translations: {
      en: {
        title: "Traditional Clothing",
        h1: "Fabrics for Traditional Clothing",
        seoTitle: "Fabrics for Traditional Clothing | Vaibhav Silks",
        seoDescription: "Satin, Crepe and Jacquard woven fabrics for Caftan, Gandoura, Jalabiya, Galabeya, Boubou and Dirac.",
        summary: "Satin, Crepe and Jacquards linked across North Africa, Gulf, West & East African hubs.",
        body: "Explore region-specific garment suitability guides across our five dedicated regional hubs above.",
      },
      fr: {
        title: "Tenues Traditionnelles",
        h1: "Tissus pour Tenues Traditionnelles",
        seoTitle: "Tissus pour Vêtements Traditionnels | Vaibhav Silks",
        seoDescription: "Satin, crêpe et jacquard pour Caftan, Gandoura, Jalabiya, Galabeya, Boubou et Dirac.",
        summary: "Satin, crêpe et jacquards pour l'Afrique du Nord, le Golfe et l'Afrique.",
        body: "Consultez nos cinq guides régionaux ci-dessus pour les applications traditionnelles par zone.",
      },
      ar: {
        title: "الأزياء التقليدية",
        h1: "أقمشة للملابس التقليدية",
        seoTitle: "أقمشة الملابس التقليدية | Vaibhav Silks",
        seoDescription: "ساتان وكريب وجاكار للقفطان والقندورة والجلابية والبوبو والديراع.",
        summary: "ساتان وكريب وجاكار لشمال أفريقيا والخليج وغرب وشرق أفريقيا.",
        body: "تصفح أدلة الاستخدام الإقليمية أعلاه لاختيار الخامات الأنسب لكل سوق.",
      },
      es: {
        title: "Vestimenta Tradicional",
        h1: "Tejidos para Vestimenta Tradicional",
        seoTitle: "Tejidos para Vestimenta Tradicional | Vaibhav Silks",
        seoDescription: "Satén, crepé y jacquard para Caftán, Gandoura, Jalabiya, Boubou y Dirac.",
        summary: "Satén, crepé y jacquard para África del Norte, Golfo y África.",
        body: "Consulte las guías regionales anteriores según el mercado tradicional.",
      },
    },
  },
  {
    slug: "robes-nightwear",
    sortOrder: 11,
    isRegional: false,
    recommendedCategories: ["satin", "crepe", "self-jacquard"],
    translations: {
      en: {
        title: "Robes & Nightwear",
        h1: "Fabrics for Robes & Nightwear",
        seoTitle: "Fabrics for Robes & Nightwear | Vaibhav Silks",
        seoDescription: "Japanese Satin Crepe, French Crepe and Self Jacquard for kimono robes, dressing gowns and nightwear.",
        summary: "Japanese Satin Crepe, French Crepe and French Crepe Self Jacquard for kimono-style robes and dressing gowns.",
        body: "Smooth skin-friendly luster on Satin Crepe paired with breathable crepe fall makes these qualities suited for kimono robes, dressing gowns and lingerie cover-ups.",
      },
      fr: {
        title: "Peignoirs & Lingerie de Nuit",
        h1: "Tissus pour Peignoirs & Nuisettes",
        seoTitle: "Tissus pour Peignoirs & Lingerie | Vaibhav Silks",
        seoDescription: "Japanese Satin Crepe, Crêpe Français et Self Jacquard pour peignoirs et lingerie.",
        summary: "Japanese Satin Crepe, Crêpe Français et Self Jacquard pour peignoirs kimono.",
        body: "Le toucher soyeux du satin crêpe allié à la souplesse du crêpe français convient aux kimonos et tenues d'intérieur.",
      },
      ar: {
        title: "الأرواب وملابس النوم",
        h1: "أقمشة للأرواب وملابس النوم",
        seoTitle: "أقمشة الأرواب وملابس النوم | Vaibhav Silks",
        seoDescription: "كريب الساتان الياباني والكريب الفرنسي وسيلف جاكار لأرواب الكيمونو وملابس النوم.",
        summary: "كريب الساتان الياباني والكريب الفرنسي وسيلف جاكار لأرواب الكيمونو وملابس النوم.",
        body: "يوفر الساتان كريب لمعة ناعمة وملمساً مريحاً للبشرة يناسب أرواب الكيمونو وملابس النوم.",
      },
      es: {
        title: "Batas y Lencería de Noche",
        h1: "Tejidos para Batas y Lencería de Noche",
        seoTitle: "Tejidos para Batas y Lencería | Vaibhav Silks",
        seoDescription: "Japanese Satin Crepe, Crepé Francés y Self Jacquard para batas y lencería.",
        summary: "Japanese Satin Crepe, Crepé Francés y Self Jacquard para batas tipo kimono.",
        body: "Suavidad satinada y caída fluida ideales para batas tipo kimono y prendas de descanso.",
      },
    },
  },
  {
    slug: "uniforms",
    sortOrder: 12,
    isRegional: false,
    recommendedCategories: ["uniform-fabrics", "georgette", "crepe"],
    translations: {
      en: {
        title: "Uniforms",
        h1: "Fabrics for Uniforms",
        seoTitle: "Fabrics for Uniforms | Vaibhav Silks",
        seoDescription: "Russian Georgette, 70x68 Georgette and Poly Crepe uniform qualities plus uniform sarees & dupattas.",
        summary: "Linked directly with our Uniform Fabrics hub and finished uniform sarees & dupattas.",
        body: "View our dedicated Uniform Fabrics category for full specifications on Russian Georgette, 70x68 Georgette, Poly Crepe, Uniform Sarees and Uniform Dupattas.",
      },
      fr: {
        title: "Uniformes",
        h1: "Tissus pour Uniformes",
        seoTitle: "Tissus pour Uniformes | Vaibhav Silks",
        seoDescription: "Georgette Russe, 70x68 et Poly Crêpe pour uniformes.",
        summary: "Relié directement à notre pôle Tissus Uniformes et produits finis.",
        body: "Consultez notre catégorie dédiée Tissus pour Uniformes pour toutes les spécifications.",
      },
      ar: {
        title: "الزي الموحد",
        h1: "أقمشة للزي الموحد",
        seoTitle: "أقمشة الزي الموحد | Vaibhav Silks",
        seoDescription: "جورجيت روسي و70x68 وبولي كريب للزي الموحد وساري ودوباتا الزي.",
        summary: "مرتبط مباشرة بقسم أقمشة الزي الموحد والساري والدوباتا الجاهزة.",
        body: "راجع قسم أقمشة الزي الموحد للحصول على المواصفات الكاملة.",
      },
      es: {
        title: "Uniformes",
        h1: "Tejidos para Uniformes",
        seoTitle: "Tejidos para Uniformes | Vaibhav Silks",
        seoDescription: "Georgette Ruso, 70x68 y Poly Crepé para uniformes.",
        summary: "Vinculado directamente al centro de Tejidos para Uniformes.",
        body: "Visite nuestra categoría dedicada de Tejidos para Uniformes.",
      },
    },
  },
  {
    slug: "occasion-wear",
    sortOrder: 13,
    isRegional: false,
    recommendedCategories: ["metallic-jacquard", "satin", "self-jacquard", "dobby-chanderi"],
    translations: {
      en: {
        title: "Occasion Wear",
        h1: "Fabrics for Occasion Wear",
        seoTitle: "Fabrics for Occasion Wear | Vaibhav Silks",
        seoDescription: "Metallic Jacquard, Satin and Self Jacquard woven fabrics for festive and evening wear.",
        summary: "Metallic Jacquard, Satin and Self Jacquard in luminous festive finishes.",
        body: "Rich woven textures and subtle metallic or tonal motifs tailored for festive ensembles, bridal layers and celebration wear.",
      },
      fr: {
        title: "Tenues de Cérémonie",
        h1: "Tissus pour Tenues de Cérémonie",
        seoTitle: "Tissus de Cérémonie | Vaibhav Silks",
        seoDescription: "Jacquard Métallique, Satin et Self Jacquard pour tenues de fête.",
        summary: "Jacquard Métallique, Satin et Self Jacquard lumineux.",
        body: "Textures tissées riches et motifs métallisés ou ton sur ton pour grandes occasions.",
      },
      ar: {
        title: "ملابس المناسبات",
        h1: "أقمشة لملابس المناسبات",
        seoTitle: "أقمشة ملابس المناسبات | Vaibhav Silks",
        seoDescription: "جاكار معدني وساتان وسيلف جاكار لملابس السهرات والمناسبات.",
        summary: "جاكار معدني وساتان وسيلف جاكار بلمسات احتفالية راقية.",
        body: "أنسجة منسوجة غنية ونقوش معدنية أو متناغمة لأزياء الاحتفالات والمناسبات.",
      },
      es: {
        title: "Ropa de Ceremonia",
        h1: "Tejidos para Ropa de Ceremonia",
        seoTitle: "Tejidos de Ceremonia | Vaibhav Silks",
        seoDescription: "Jacquard Metálico, Satén y Self Jacquard para fiesta y ceremonia.",
        summary: "Jacquard Metálico, Satén y Self Jacquard festivos.",
        body: "Texturas tejidas ricas con motivos metálicos o tonales para eventos y ceremonias.",
      },
    },
  },
  {
    slug: "fashion-apparel",
    sortOrder: 14,
    isRegional: false,
    recommendedCategories: ["crepe", "satin", "viscose-rayon", "slub-linen-look", "specialty"],
    translations: {
      en: {
        title: "Fashion Apparel",
        h1: "Fabrics for Fashion Apparel",
        seoTitle: "Fabrics for Fashion Apparel | Vaibhav Silks",
        seoDescription: "Versatile woven chiffon, crepe, satin, viscose, slub and specialty qualities for garment makers.",
        summary: "Comprehensive woven fabric families supporting seasonal womenswear and resort collections.",
        body: "From fluid satins and printed viscoses to structured linen-look slubs and signature Surat specialty fabrics, our range adapts to diverse fashion production lines.",
      },
      fr: {
        title: "Prêt-à-porter & Mode",
        h1: "Tissus pour Prêt-à-porter",
        seoTitle: "Tissus Prêt-à-porter en Gros | Vaibhav Silks",
        seoDescription: "Mousseline, crêpe, satin, viscose, slub et tissus spéciaux pour confectionneurs.",
        summary: "Familles complètes de tissus tissés pour collections saisonnières.",
        body: "Des satins fluides aux viscoses imprimées et slubs structurés, notre catalogue s'adapte à vos collections.",
      },
      ar: {
        title: "الأزياء والملابس الجاهزة",
        h1: "أقمشة للأزياء والملابس الجاهزة",
        seoTitle: "أقمشة الأزياء بالجملة | Vaibhav Silks",
        seoDescription: "شيفون وكريب وساتان وفيسكوز وسلاب وخامات خاصة لمصانع الملابس.",
        summary: "عائلات أقمشة منسوجة متكاملة لدعم خطوط إنتاج الملابس الموسمية.",
        body: "من الساتان الانسيابي والفيسكوز المطبوع إلى السلاب المتماسك، تلبي خاماتنا مختلف خطوط الإنتاج.",
      },
      es: {
        title: "Confección de Moda",
        h1: "Tejidos para Confección de Moda",
        seoTitle: "Tejidos para Moda al por Mayor | Vaibhav Silks",
        seoDescription: "Chiffon, crepé, satén, viscosa, slub y tejidos especiales para confección.",
        summary: "Amplia gama de tejidos planos para colecciones de temporada.",
        body: "Desde satenes fluidos y viscosas estampadas hasta slubs estructurados y calidades especiales.",
      },
    },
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

  // 2. Locales (preserve admin edits via $setOnInsert)
  for (const loc of SEED_LOCALES) {
    await LocaleConfigModel.updateOne(
      { code: loc.code },
      { $setOnInsert: { ...loc, isActive: true } },
      { upsert: true }
    );
  }

  // 3. 13 Fabric Categories (preserve admin edits via $setOnInsert)
  for (const cat of SEED_CATEGORIES) {
    await CategoryModel.updateOne(
      { slug: cat.slug },
      { $setOnInsert: { ...cat, isActive: true } },
      { upsert: true }
    );
  }

  // 4. Canonical Products across all 13 categories (preserve admin edits via $setOnInsert; backfill missing locale keys only)
  const allProducts = [...SEED_PRODUCTS, ...EXTRA_SEED_PRODUCTS];
  for (const prod of allProducts) {
    await ProductModel.updateOne(
      { slug: prod.slug },
      { $setOnInsert: { ...prod, isActive: true } },
      { upsert: true }
    );
    const existing = await ProductModel.findOne({ slug: prod.slug }).select("translations").lean();
    const existingTrans = (existing?.translations as Record<string, unknown> | undefined) ?? {};
    const backfillSet: Record<string, unknown> = {};
    for (const locCode of ["fr", "ar", "es", "pt"] as const) {
      const seedLoc = (prod.translations as Record<string, Record<string, unknown>>)[locCode];
      if (!seedLoc) continue;
      const curLoc = existingTrans[locCode] as Record<string, unknown> | undefined;
      if (!curLoc || (!curLoc.shortSummary && !curLoc.description)) {
        backfillSet[`translations.${locCode}`] = seedLoc;
      } else {
        if (!curLoc.specs && seedLoc.specs) backfillSet[`translations.${locCode}.specs`] = seedLoc.specs;
        if (!curLoc.applications && seedLoc.applications) {
          backfillSet[`translations.${locCode}.applications`] = seedLoc.applications;
        }
        if (!curLoc.seoDescription && seedLoc.seoDescription) {
          backfillSet[`translations.${locCode}.seoDescription`] = seedLoc.seoDescription;
        }
      }
    }
    if (Object.keys(backfillSet).length > 0) {
      await ProductModel.updateOne({ slug: prod.slug }, { $set: backfillSet });
    }
  }

  // 5. 7 Finished Textile Products
  for (const fin of SEED_FINISHED_PRODUCTS) {
    await FinishedProductModel.updateOne(
      { slug: fin.slug },
      { $setOnInsert: { ...fin, isActive: true } },
      { upsert: true }
    );
  }

  // 6. 14 Application & Regional Hubs
  for (const hub of SEED_APPLICATIONS) {
    await ApplicationHubModel.updateOne(
      { slug: hub.slug },
      { $setOnInsert: { ...hub, isActive: true } },
      { upsert: true }
    );
  }

  // 7. Company Profile Settings (preserve admin edits via $setOnInsert)
  await CompanySettingModel.updateOne(
    { key: "company_profile" },
    {
      $setOnInsert: {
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
          customerReplyToEmail: "sales@vaibhavsilks.com",
          website: "www.vaibhavsilks.com",
          approvedCataloguePdfUrl: null,
          gaMeasurementId: "",
          gscVerificationToken: "",
        },
      },
    },
    { upsert: true }
  );

  // 8. Seed P0 / SEO URL Rules
  for (const rule of SEED_URL_RULES) {
    await UrlRuleModel.updateOne(
      { sourcePath: rule.sourcePath },
      { $setOnInsert: { ...rule, isActive: true } },
      { upsert: true }
    );
  }
}
