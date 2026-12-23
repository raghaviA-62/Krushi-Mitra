"""Automatic default catalog & agricultural knowledge seeding on startup."""
from sqlalchemy import select, func
from sqlalchemy.orm import Session
from app.models_extra import Crop, AgriculturalKnowledge

CROPS: dict[str, list[str]] = {
    "Cereals & Millets": [
        "Rice (Paddy)", "Ragi (Finger Millet)", "Maize (Corn)", "Sorghum (Jowar)",
        "Pearl Millet (Bajra)", "Foxtail Millet (Navane)", "Wheat", "Barley",
    ],
    "Pulses & Legumes": [
        "Red Gram (Toor Dal)", "Green Gram (Moong)", "Black Gram (Urad)",
        "Chickpea (Bengal Gram / Chana)", "Horse Gram (Huruli)", "Cowpea (Alasande)",
        "Soybean", "Lentil (Masoor)",
    ],
    "Oilseeds": [
        "Groundnut (Peanut)", "Sunflower", "Sesame (Til / Ellu)", "Mustard",
        "Castor", "Coconut", "Linseed", "Safflower",
    ],
    "Vegetables (Horticulture)": [
        "Tomato", "Onion", "Chilli (Green / Dry)", "Potato", "Brinjal (Eggplant)",
        "Cabbage", "Cauliflower", "Okra (Lady's Finger)", "Carrot", "Cucumber",
        "Beans", "Garlic", "Ginger", "Capsicum", "Pumpkin",
    ],
    "Fruits": [
        "Mango (Alphonso / Badami)", "Banana (Yelakki / Robusta)", "Papaya",
        "Pomegranate", "Guava", "Watermelon", "Grapes", "Citrus (Sweet Lime / Mosambi)",
        "Sapota (Chikoo)", "Pineapple",
    ],
    "Spices & Condiments": [
        "Turmeric", "Black Pepper", "Cardamom", "Coriander (Dhania)", "Cumin (Jeera)",
        "Fenugreek (Methi)", "Clove", "Cinnamon", "Fennel Seeds (Saunf)",
    ],
    "Commercial & Plantation": [
        "Sugarcane", "Cotton", "Coffee (Arabica / Robusta)", "Arecanut (Betel Nut)",
        "Tea", "Tobacco", "Rubber", "Cashew Nut",
    ],
    "Dairy & Farm Products": [
        "Cow Milk", "Buffalo Milk", "Desi Ghee", "Farm Fresh Eggs",
        "Natural Honey", "Jaggery (Bella)",
    ],
    "Organic Inputs & Compost": [
        "Vermicompost", "Farmyard Manure (FYM)", "Jeevamrutha", "Neem Cake",
        "Bio-Fertilizer", "Cocopeat",
    ],
}

KNOWLEDGE_DOCS: list[dict[str, str]] = [
    {
        "title": "Ragi (Finger Millet) Cultivation & Soil Guide - Karnataka",
        "source": "UAS Bengaluru / ICAR Package of Practices",
        "language": "en",
        "content": (
            "Ragi thrives in red loamy and sandy loam soils with pH 5.5 to 7.5. Recommended Karnataka varieties "
            "include GPU-28, GPU-48, and MR-1. Optimal sowing window for Kharif is July to early August. "
            "Apply farmyard manure (FYM) 7.5 to 10 tonnes/ha before monsoon sowing and maintain spacing of 30cm x 10cm. "
            "Intercropping Ragi with Red Gram (8:2 row ratio) protects soil nitrogen and stabilizes farmer income."
        ),
    },
    {
        "title": "Tomato Early Blight & Leaf Curl Management",
        "source": "IIHR Bengaluru / KVK Advisory",
        "language": "en",
        "content": (
            "For Tomato cultivation in Kolar, Chikkaballapura, and Bengaluru Rural, avoid waterlogging and stake plants early. "
            "Whiteflies spread Tomato Leaf Curl Virus; use yellow sticky traps (12/acre) and neem oil (Azadirachtin 1500 ppm) "
            "as preventative IPM. Mulching with paddy straw conserves moisture and prevents soil-borne blight splash on lower leaves."
        ),
    },
    {
        "title": "Soil pH Correction & N-P-K Balancing",
        "source": "ICAR Krishi Vigyan Kendra (KVK)",
        "language": "en",
        "content": (
            "Acidic soils (pH below 5.8) common in Malnad & Coastal Karnataka reduce phosphorus availability; apply agricultural lime "
            "during summer ploughing. Alkaline black soils (pH above 8.0) in North Karnataka benefit from gypsum, green manuring "
            "(Daincha/Sunnhemp), and organic compost. Always test soil every 2 seasons before basal fertilizer application."
        ),
    },
    {
        "title": "Drip Irrigation & Moisture Conservation for Horticulture",
        "source": "Department of Horticulture, Karnataka",
        "language": "en",
        "content": (
            "Drip irrigation saves 40-55% water compared to flood irrigation for Banana, Pomegranate, Tomato, and Chilli. "
            "Schedule irrigation early morning or late evening to cut evaporation loss. Pair drip lines with plastic or organic "
            "straw mulch to maintain root-zone moisture at 22-28°C and suppress weeds."
        ),
    },
    {
        "title": "APMC Mandi vs Direct Farm-to-Buyer Selling",
        "source": "Krushi Mitra Market Guide",
        "language": "en",
        "content": (
            "Check daily Karnataka APMC modal rates before accepting farmgate broker quotes. Grading produce into Grade A (uniform size, "
            "clean, dry) and Grade B increases direct retail price realization by 20-35%. Use Krushi Mitra's Margin Calculator "
            "to benchmark mandi arrivals against direct retail prices."
        ),
    },
    {
        "title": "ರಾಗಿ ಬೆಳೆ ಮತ್ತು ಮಣ್ಣಿನ ನಿರ್ವಹಣೆ ಮಾರ್ಗದರ್ಶಿ (Ragi Guide in Kannada)",
        "source": "UAS Bengaluru / KVK",
        "language": "kn",
        "content": (
            "ಕರ್ನಾಟಕದ ಕೆಂಪು ಮಣ್ಣಿನಲ್ಲಿ ರಾಗಿ (GPU-28, MR-1) ಉತ್ತಮವಾಗಿ ಬೆಳೆಯುತ್ತದೆ. ಜುಲೈ-ಆಗಸ್ಟ್ ತಿಂಗಳು ಖಾರಿಫ್ ಬಿತ್ತನೆಗೆ ಸೂಕ್ತವಾಗಿದೆ. "
            "ಬಿತ್ತನೆಗೂ ಮುನ್ನ ಕೊಟ್ಟಿಗೆ ಗೊಬ್ಬರ ಅಥವಾ ಎರೆಹುಳು ಗೊಬ್ಬರವನ್ನು ಭೂಮಿಗೆ ಸೇರಿಸಿ. ರಾಗಿ ಜೊತೆಗೆ ತೊಗರಿ (8:2) ಅಂತರ ಬೆಳೆ ಬೆಳೆದರೆ ಮಣ್ಣಿನ ಸಾರಜನಕ ಹೆಚ್ಚುತ್ತದೆ."
        ),
    },
    {
        "title": "ಟೊಮೆಟೊ ಎಲೆ ರೋಗ ಮತ್ತು ನೀರಾವರಿ ಸಲಹೆ (Tomato & Irrigation in Kannada)",
        "source": "IIHR / ತೋಟಗಾರಿಕೆ ಇಲಾಖೆ",
        "language": "kn",
        "content": (
            "ಟೊಮೆಟೊ ಬೆಳೆಯಲ್ಲಿ ಹನಿ ನೀರಾವರಿ (Drip irrigation) ಬಳಸುವುದರಿಂದ 40% ನೀರು ಉಳಿತಾಯವಾಗುತ್ತದೆ. ಬಿಳಿ ನೊಣ ನಿಯಂತ್ರಣಕ್ಕೆ "
            "ಹಳದಿ ಅಂಟು ಬಲೆಗಳನ್ನು (12/ಎಕರೆ) ಅಳವಡಿಸಿ ಮತ್ತು ಬೇವಿನ ಎಣ್ಣೆ ಸಿಂಪಡಿಸಿ. ಮಲ್ಚಿಂಗ್ ಮಾಡುವುದರಿಂದ ಕಳೆ ಮತ್ತು ರೋಗ ತಡೆಯಬಹುದು."
        ),
    },
]


def ensure_default_data(db: Session) -> None:
    """Populate Crop catalog and approved AgriculturalKnowledge when tables are empty."""
    existing_crops = db.scalar(select(func.count(Crop.id))) or 0
    if existing_crops == 0:
        for category, names in CROPS.items():
            for name in names:
                db.add(Crop(name=name, category=category, active=True))

    existing_docs = db.scalar(select(func.count(AgriculturalKnowledge.id))) or 0
    if existing_docs == 0:
        for doc in KNOWLEDGE_DOCS:
            db.add(AgriculturalKnowledge(
                title=doc["title"],
                source=doc["source"],
                language=doc["language"],
                content=doc["content"],
                approved=True,
            ))

    if existing_crops == 0 or existing_docs == 0:
        db.commit()
